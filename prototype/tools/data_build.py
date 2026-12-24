#!/usr/bin/env python3
"""data/*.csv + data/collegium_data.json → prototype/js/data_gen.js (게임·시뮬레이터가 함께 읽는 데이터 파일)

    python prototype/tools/data_build.py          # 검사 후 생성
    python prototype/tools/data_build.py --check  # 검사만 (파일을 만들지 않음)

검사에서 오류가 하나라도 나오면 파일을 만들지 않고 종료 코드 1로 끝난다. 경고는 알려 주기만 한다.
collegium_data.json 은 소재 편집기(tools/material_editor)가 저장하는 파일이다. 없으면 건너뛴다.
CSV는 엑셀·구글 시트에서 'CSV UTF-8'로 저장한다."""
import csv, json, math, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'data')
OUT = os.path.join(ROOT, 'js', 'data_gen.js')
SCHEMA = json.load(open(os.path.join(ROOT, 'tools', 'balance_schema.json'), encoding='utf-8'))
ALLOW_NEG = {'late.base', 'adv.restRisk', 'adv.restSpend', 'adv.restSocial', 'adv.inviteSocial', 'adv.inviteRel', 'adv.inviteRisk'}   # 음수를 허용하는 설정 (늦장 기본 확률: 성향 보정과 더해 0 아래는 0으로 침, 2026-11-18 결정 30 · 2026-11-27 바닥 ①: 쉼 · 권유의 성향 보정 %p)

GRADES = ['F', 'E', 'D', 'C', 'B', 'A', 'S']
STATS = ['힘', '민첩', '지력', '정신', '기교']
FACES = ['smile', 'serious', 'laugh', 'worried', 'awkward', 'surprised']
EVENTS = ['accept', 'depart', 'success', 'fail', 'levelup', 'gradeup', 'meal', 'meal_dish', 'drink', 'first', 'chat',
          'iv_start', 'iv_wave', 'iv_boss', 'iv_down', 'iv_rest', 'iv_castle', 'iv_win', 'iv_lose',   # iv_ = 침공 (2026-11-17)
          'hurry',   # hurry = 주가 넘어가 서둘러 자리로 갈 때 (2026-11-19)
          'qk_quarrel', 'qk_oversleep', 'qk_cowardQuit', 'qk_cowardFlee', 'qk_sneak', 'qk_cover', 'qk_selfFlee', 'qk_hunger', 'qk_omenWait', 'qk_rush',
          'hint_1', 'hint_2', 'hint_3a', 'hint_3b']   # hint_ = 소문 조합 힌트 (2026-11-20 야간, {fx} {m1} {m2} {dish} {n})   # qk_ = 버릇이 터질 때 (2026-11-20 야간, 기록 kind 'quirk' · qev)
# meal_dish · lina_meal_dish = 먹는 요리 이름 {요리} 넣은 식사 대사 (2026-11-23 3차 8번)
TONES = ['bold', 'careful', 'friendly', 'loner', 'plain']
LINA_EVENTS = ['lina_meal', 'lina_meal_dish', 'lina_drink', 'lina_depart', 'lina_first', 'lina_success', 'lina_fail', 'lina_ledger', 'lina_unlock', 'lina_idle',
               'lina_iv_start', 'lina_iv_win', 'lina_iv_lose']
# 장면별로 쓸 수 있는 {변수}
SCENES = {'start': [], 'newgame': [], 'load': ['date'], 'gradeup': ['grade'],
          'promo_ready': ['name'], 'promo_held': ['name'], 'promo_accepted': ['name', 'cls'], 'promo_declined': ['name'],
          'monthly_deficit': ['loss', 'quests', 'success'], 'monthly_good': ['net', 'quests', 'success', 'rate'],
          'monthly_meal': ['meal'], 'monthly_low': ['rate', 'net'], 'monthly_normal': ['net', 'quests', 'success', 'advs']}

errors, warns = [], []
def err(f, line, msg): errors.append(f'{f} {line}행: {msg}')
def cerr(where, msg): errors.append(f'collegium_data.json {where}: {msg}')
def cwarn(where, msg): warns.append(f'collegium_data.json {where}: {msg}')

def read(name, cols):
    path = os.path.join(DATA, name)
    with open(path, encoding='utf-8-sig', newline='') as fp:
        rows = list(csv.reader(fp))
    if not rows or [c.strip() for c in rows[0][:len(cols)]] != cols:
        err(name, 1, f'첫 줄(열 이름)이 {",".join(cols)} 이어야 합니다'); return []
    out = []
    for i, r in enumerate(rows[1:], start=2):
        if not any(c.strip() for c in r): continue          # 빈 줄은 건너뜀
        r = (r + [''] * len(cols))[:len(cols)]
        out.append((i, {c: v.strip() for c, v in zip(cols, r)}))
    return out

def num(s):
    v = float(s)
    return int(v) if v == int(v) and '.' not in s else v

# ---------- 밸런스 ----------
balance, seen = {}, set()
for ln, r in read('balance.csv', ['구분', '항목', '값', '설명']):
    key = f"{r['구분']}.{r['항목']}"
    if key not in SCHEMA: err('balance.csv', ln, f'알 수 없는 항목 {key} (새 항목은 프로그래머가 코드와 함께 추가합니다)'); continue
    if key in seen: err('balance.csv', ln, f'{key} 가 두 번 나옵니다'); continue
    seen.add(key)
    try:
        parts = [num(x.strip()) for x in r['값'].split('|')]
    except ValueError:
        err('balance.csv', ln, f"{key} 값 '{r['값']}' 에 숫자가 아닌 것이 있습니다"); continue
    n = SCHEMA[key]
    if n == 0:
        if len(parts) != 1: err('balance.csv', ln, f'{key} 는 숫자 하나여야 합니다'); continue
        val = parts[0]
    else:
        if len(parts) != n: err('balance.csv', ln, f'{key} 는 값이 {n}개여야 합니다 (지금 {len(parts)}개, | 로 구분)'); continue
        val = parts
    if key not in ALLOW_NEG and any(x < 0 for x in (parts)): err('balance.csv', ln, f'{key} 에 음수가 있습니다')
    sec, k = key.split('.', 1); balance.setdefault(sec, {})[k] = val
for key in SCHEMA:
    if key not in seen: err('balance.csv', '-', f'{key} 항목이 빠졌습니다')

# ---------- 의뢰 종류 ----------
qrows = read('quest_types.csv', ['번호', '이름', '설명'])
qtypes = [r['이름'] for _, r in qrows]
if len(qtypes) != 5: err('quest_types.csv', '-', f'의뢰 종류는 5개여야 합니다 (지금 {len(qtypes)}개). 종류 추가는 규칙 변경이라 프로그래머와 함께 합니다')
for ln, r in qrows:
    if not r['이름']: err('quest_types.csv', ln, '이름이 비었습니다')

# ---------- 이름 ----------
names = [r['이름'] for _, r in read('names.csv', ['이름']) if r['이름']]
if len(names) < 20: err('names.csv', '-', '모험가 이름은 20개 이상 필요합니다')
dup = {n for n in names if names.count(n) > 1}
if dup: err('names.csv', '-', f'겹치는 이름: {", ".join(sorted(dup))}')

# ---------- 요리·스킬 ----------
meals = []
for ln, r in read('meals.csv', ['등급', '요리', '재료', '효과', '그릇', '계단']):   # 2026-12-03 5-25 계-A: 계단(비면 1 · 1 기본 · 3 고급 — 간판은 줄을 만들지 않음)
    if r['등급'] not in GRADES: err('meals.csv', ln, f"등급 '{r['등급']}' 은 F E D C B A S 중 하나여야 합니다")
    if not r['요리']: err('meals.csv', ln, '요리 이름이 비었습니다')
    serv = 2   # 2026-11-19 결정 37: 재료 1세트로 만드는 그릇 수 (요리마다, 비면 2) [임시]
    if r['그릇']:
        try: serv = int(r['그릇'])
        except ValueError: err('meals.csv', ln, f"그릇 '{r['그릇']}' 은 1 이상의 정수여야 합니다")
        if serv < 1: err('meals.csv', ln, '그릇은 1 이상이어야 합니다')
    tier = 1
    if r['계단']:
        try: tier = int(r['계단'])
        except ValueError: err('meals.csv', ln, f"계단 '{r['계단']}' 은 1 · 2 · 3 가운데 하나여야 합니다")
        if tier not in (1, 2, 3): err('meals.csv', ln, '계단은 1 · 2 · 3 가운데 하나여야 합니다')
    meals.append({'grade': r['등급'], 'name': r['요리'], 'ingredient': r['재료'], 'effect': r['효과'], 'serv': serv, 'tier': tier})
# 버릇 (2026-11-20 야간 · docs/design/proposal_quirks_v1.md): 글 · 아이콘 · 막는 성향. 수치는 balance.csv quirk 구분
QUIRK_KEYS = ['hot', 'drunk', 'coward', 'bluff', 'devoted', 'selfish', 'glutton', 'omen', 'rival']   # 규칙 코드(combat.js QK)가 아는 키
quirks = []
if os.path.exists(os.path.join(DATA, 'quirks.csv')):
    for ln, r in read('quirks.csv', ['키', '이름', '장점', '리스크', '피하는 방법', '막는 성향', '아이콘', '설명']):
        if r['키'] not in QUIRK_KEYS: err('quirks.csv', ln, f"키 '{r['키']}' 를 모릅니다 (새 버릇은 프로그래머가 규칙과 함께 추가합니다: {' '.join(QUIRK_KEYS)})"); continue
        if not r['이름']: err('quirks.csv', ln, '이름이 비었습니다')
        blk = None
        if r['막는 성향']:
            m = re.match(r'^(risk|spend|social):([012])$', r['막는 성향'].strip())
            if not m: err('quirks.csv', ln, "막는 성향은 비움 또는 risk:0~2 · spend:0~2 · social:0~2 여야 합니다"); continue
            blk = [m.group(1), int(m.group(2))]
        quirks.append({'key': r['키'], 'name': r['이름'], 'good': r['장점'], 'bad': r['리스크'], 'avoid': r['피하는 방법'], 'block': blk, 'icon': r['아이콘'], 'desc': (r.get('설명') or '').strip()})   # desc = 화면 마우스 설명 (숫자 없이, 2026-11-20 사용자 확정)
    if len({q['key'] for q in quirks}) != len(quirks): err('quirks.csv', '-', '같은 키가 두 번 나옵니다')
# 던전 (2026-11-20 · docs/design/proposal_dungeon_v1.md): 방 · 길 · 적 / 특별 장비 · 요리 · 보스 몬스터. 수치 스위치는 balance.csv dungeon
dungeons = {}
if os.path.exists(os.path.join(DATA, 'dungeons.csv')):
    for ln, r in read('dungeons.csv', ['던전', '이름', '등급', '방', '길', '적', '메모']):
        k = r['던전']; d = dungeons.setdefault(k, {'key': k, 'name': r['이름'], 'g': GRADES.index(r['등급']) if r['등급'] in GRADES else 0, 'rooms': {}, 'mobs': {}, 'items': [], 'dish': None})
        if r['길'] not in ('기본', '위험', '안전'): err('dungeons.csv', ln, '길은 기본 · 위험 · 안전 중 하나'); continue
        foes = []
        for part in r['적'].split('|'):
            if ':' not in part: err('dungeons.csv', ln, f"적 '{part}' 은 몬스터키:수 형식"); continue
            m, c = part.split(':', 1); foes.append({'m': m.strip(), 'n': int(c)})
        d['rooms'].setdefault(r['방'], {})[{'기본': 'base', '위험': 'risky', '안전': 'safe'}[r['길']]] = foes
if os.path.exists(os.path.join(DATA, 'dungeon_items.csv')):
    for ln, r in read('dungeon_items.csv', ['종류', '키', '이름', '던전', '칸', '등급', '공격', '체력', '방어', '세트', '재료', '그림', '설명']):
        d = dungeons.get(r['던전'])
        if not d: err('dungeon_items.csv', ln, f"던전 '{r['던전']}' 이 dungeons.csv에 없습니다"); continue
        rec = [{'m': p.split(':')[0].strip(), 'n': int(p.split(':')[1])} for p in r['재료'].split('|') if ':' in p]
        g = GRADES.index(r['등급']) if r['등급'] in GRADES else 0
        f = lambda v: num(v) if v else 0
        if r['종류'] == '몬스터': d['mobs'][r['키']] = {'id': r['키'], 'name': r['이름'], 'atk': f(r['공격']), 'hp': f(r['체력']), 'def': f(r['방어']), 'boss': True, 'img': r['그림']}
        elif r['종류'] == '장비':
            slot = {'무기': 0, '방어구': 1, '장신구': 2}.get(r['칸'])
            if slot is None: err('dungeon_items.csv', ln, '칸은 무기 · 방어구 · 장신구'); continue
            d['items'].append({'key': r['키'], 'name': r['이름'], 'slot': slot, 'g': g, 'atk': f(r['공격']), 'hp': f(r['체력']), 'def': f(r['방어']), 'set': r['세트'] or None, 'rare': not r['세트'], 'recipe': rec, 'icon': r['그림'], 'desc': r['설명']})
        elif r['종류'] == '요리': d['dish'] = {'key': r['키'], 'name': r['이름'], 'g': g, 'recipe': rec, 'icon': r['그림'], 'desc': r['설명']}
        else: err('dungeon_items.csv', ln, '종류는 몬스터 · 장비 · 요리')
skills = []
for ln, r in read('skills.csv', ['계열', '단계', '직업', '스킬', '종류', '효과']):
    if r['계열'] not in STATS: err('skills.csv', ln, f"계열 '{r['계열']}' 은 {' '.join(STATS)} 중 하나여야 합니다")
    skills.append({'line': r['계열'], 'stage': r['단계'], 'class': r['직업'], 'name': r['스킬'], 'type': r['종류'], 'effect': r['효과']})

# ---------- 말풍선 ----------
speech = {'L': {e: {t: [] for t in TONES} for e in EVENTS}, 'rumor': [], 'lina': {e: [] for e in LINA_EVENTS}}
EMO_KINDS = ['win', 'sweat', 'note', 'heart', 'anger', 'smile', 'qex', 'spark']   # 감정 아이콘 (2026-11-18, js/emote.js)
speech['emo'] = {}   # 대사 → 감정 아이콘 (말풍선이 뜰 때 이름표 옆에 같이 뜸)
for ln, r in read('speech.csv', ['상황', '말투', '대사', '메모', '감정']):
    e, t, line = r['상황'], r['말투'], r['대사']
    if not line: err('speech.csv', ln, '대사가 비었습니다'); continue
    if r['감정']:
        if r['감정'] not in EMO_KINDS: err('speech.csv', ln, f"감정 '{r['감정']}' 은 비움 또는 {' '.join(EMO_KINDS)} 중 하나여야 합니다")
        else: speech['emo'][line] = r['감정']
    if e == 'rumor': speech['rumor'].append(line)
    elif e in LINA_EVENTS: speech['lina'][e].append(line)
    elif e in EVENTS:
        if t not in TONES: err('speech.csv', ln, f"말투 '{t}' 는 {' '.join(TONES)} 중 하나여야 합니다"); continue
        speech['L'][e][t].append(line)
    else: err('speech.csv', ln, f"상황 '{e}' 을 모릅니다 ({' '.join(EVENTS + ['rumor'] + LINA_EVENTS)})")
for e in EVENTS:
    if not speech['L'][e]['plain']: err('speech.csv', '-', f'{e} 상황에 보통(plain) 말투 대사가 하나도 없습니다')
for e in LINA_EVENTS:
    if not speech['lina'][e]: err('speech.csv', '-', f'{e} 리나 대사가 하나도 없습니다')

# ---------- 모험가끼리 대화 (2026-11-13, docs/design/character_talk_v1.md) ----------
TALK_SITS = ['table', 'board', 'idle', 'depart', 'return_ok', 'return_fail', 'battle_start', 'battle_hit', 'battle_heal', 'battle_win', 'battle_lose', 'town']
TALK_ROLES = ['open', 'reply', 'close']
talk = {}
for ln, r in read('talk.csv', ['상황', '역할', '말투', '관계', '대사', '메모', '감정']):
    st, ro, t, rel, line = r['상황'], r['역할'], r['말투'], r['관계'], r['대사']
    if not line: err('talk.csv', ln, '대사가 비었습니다'); continue
    if r['감정']:
        if r['감정'] not in EMO_KINDS: err('talk.csv', ln, f"감정 '{r['감정']}' 은 비움 또는 {' '.join(EMO_KINDS)} 중 하나여야 합니다")
        else: speech['emo'][line] = r['감정']   # {a} {b} {q} 가 든 줄은 채운 뒤 글이 달라짐 → Speech 가 채우기 전 글로 찾음
    if st not in TALK_SITS: err('talk.csv', ln, f"상황 '{st}' 을 모릅니다 ({' '.join(TALK_SITS)})"); continue
    if ro not in TALK_ROLES: err('talk.csv', ln, f"역할 '{ro}' 은 open reply close 중 하나여야 합니다"); continue
    if t not in TONES + ['any']: err('talk.csv', ln, f"말투 '{t}' 는 {' '.join(TONES)} any 중 하나여야 합니다"); continue
    if rel not in ('', 'good', 'bad'): err('talk.csv', ln, f"관계 '{rel}' 은 비움 good bad 중 하나여야 합니다"); continue
    for v in re.findall(r'\{(\w+)\}', line):
        if v not in ('a', 'b', 'q'): err('talk.csv', ln, f"{{{v}}} 는 쓸 수 없습니다 (a b q)")
    talk.setdefault(st, {}).setdefault(ro, {}).setdefault(t, []).append([line, rel])
for st, R_ in talk.items():
    if 'open' not in R_ or 'reply' not in R_: err('talk.csv', '-', f'{st} 상황에 open · reply 대사가 모두 있어야 합니다')
speech['talk'] = talk

# ---------- 대화 장면 ----------
dialog = {}
for ln, r in read('dialog.csv', ['장면', '순서', '표정', '대사', '메모']):
    sc = r['장면']
    if sc not in SCENES: err('dialog.csv', ln, f"장면 '{sc}' 을 모릅니다 ({' '.join(SCENES)})"); continue
    if r['표정'] not in FACES: err('dialog.csv', ln, f"표정 '{r['표정']}' 은 {' '.join(FACES)} 중 하나여야 합니다")
    for v in re.findall(r'\{(\w+)\}', r['대사']):
        if v not in SCENES[sc]: err('dialog.csv', ln, f"{sc} 장면에서는 {{{v}}} 를 쓸 수 없습니다 (쓸 수 있는 것: {', '.join(SCENES[sc]) or '없음'})")
    try: order = float(r['순서'])
    except ValueError: err('dialog.csv', ln, '순서는 숫자여야 합니다'); continue
    dialog.setdefault(sc, []).append((order, {'face': r['표정'], 'text': r['대사']}))
for sc in SCENES:
    if sc not in dialog: err('dialog.csv', '-', f'{sc} 장면 대사가 없습니다')
dialog = {k: [x for _, x in sorted(v, key=lambda t: t[0])] for k, v in dialog.items()}


# ---------- 편집기 데이터 (collegium_data.json) ----------
# 자동값 계산은 편집기(tools/material_editor)의 durCalc·questFinal 과 같은 식이다. 한쪽을 바꾸면 다른 쪽도 맞춘다.
QTYPE_KEYS = ['slay', 'hunt', 'study', 'guard', 'mine']           # quest_types.csv 순서와 같음
MAT_LINES = QTYPE_KEYS + ['food', 'restore', 'etc']
QCATS = ['req', 'main', 'sub', 'promo', 'res']
GEAR_TYPES = {'sword': 'weapon', 'bow': 'weapon', 'staff': 'weapon', 'mace': 'weapon', 'dagger': 'weapon', 'heavy': 'armor', 'light': 'armor', 'robe': 'armor',
              'ring': 'acc', 'anklet': 'acc', 'necklace': 'acc', 'rosary': 'acc', 'gloves': 'acc'}
REGIONS = ['forest', 'grass', 'desert', 'town']
TALK_KEYS = ['appear', 'accept', 'hold', 'success', 'fail']
ROLES = ['주', '부', '복원', '기타']
TRUST_S, TRUST_F = balance['quest'].get('trustSucc', 1), balance['quest'].get('trustFail', 2)   # 2026-11-12: balance.csv quest.trustSucc·trustFail (예전 코드 고정값 0.3·0.6)
hround = lambda x, nd=0: math.floor(x * 10 ** nd + 0.5) / 10 ** nd if nd else int(math.floor(x + 0.5))   # JS Math.round 와 같은 반올림

def dur_calc(rules, gi, d, n=None):
    Q = balance.get('quest', {})
    bw = Q['weeks'][gi]; w = bw + d
    if w < 1: return None
    reward = Q['reward'][gi] * rules['rMul'] ** d; capped = False
    if rules['cap'] and d > 0 and gi < 6:
        lim = Q['reward'][gi + 1] / Q['weeks'][gi + 1] * w
        if reward > lim: reward, capped = lim, True
    return {'weeks': w, 'reward': hround(reward), 'capped': capped,
            'ref': hround(Q['ref'][gi] * (1 + rules['refPct'] / 100 * d), 1),
            'death': 1 - (1 - Q['deathBase'][gi]) ** (w / bw),
            'mon': None if n is None else max(1, hround(n * rules['mMul'] ** d))}

content = None
CPATH = os.path.join(DATA, 'collegium_data.json')
if os.path.exists(CPATH) and not errors:          # 밸런스에 오류가 있으면 계산을 못 하므로 건너뜀
    try:
        cd = json.load(open(CPATH, encoding='utf-8'))
    except ValueError as e:
        cerr('-', f'JSON 형식이 깨졌습니다 ({e})'); cd = None
    if cd is not None and (cd.get('format') != 'collegium-data' or cd.get('version') != 3):
        cerr('-', 'format "collegium-data", version 3 파일이 아닙니다. 소재 편집기에서 다시 저장하세요'); cd = None
    if cd is not None:
        R = {'rMul': 2, 'mMul': 1.5, 'refPct': 5, 'dMin': -1, 'dMax': 2, 'cap': True}; R.update(cd.get('rules') or {})
        if R['rMul'] < 1 or R['mMul'] < 1 or R['refPct'] < 0: cerr('rules', '배수는 1 이상, 기준치 증가는 0 이상이어야 합니다')
        if R['dMin'] > 0 or R['dMax'] < 0: cerr('rules', '기간 줄이기 한도는 0 이하, 늘리기 한도는 0 이상이어야 합니다')
        mats, items, quests = cd.get('materials', []), cd.get('items', []), cd.get('quests', [])
        ENH = cd.get('enhance') or [4, 8, 13, 20, 28, 39, 53, 70, 88, 110]     # 강화 누적 상승률(%) +1~+10
        if len(ENH) != 10 or any(not isinstance(x, int) or x < 0 for x in ENH) or any(ENH[i] < ENH[i - 1] for i in range(1, 10)):
            cerr('enhance', '강화 곡선은 0 이상 정수 10개, 앞 단계보다 작지 않아야 합니다')
        def uniq(lst, label):
            ids = [x.get('id') for x in lst]
            for i in sorted({i for i in ids if ids.count(i) > 1}): cerr(label, f'id {i} 가 두 번 이상 나옵니다')
            return set(ids)
        mat_ids, qids = uniq(mats, 'materials'), uniq(quests, 'quests'); uniq(items, 'items')
        mons = cd.get('monsters', []); mon_ids = uniq(mons, 'monsters'); MON = {m.get('id'): m for m in mons}
        for m in mons:
            w = f"몬스터 {m.get('id')}({m.get('name')})"
            if not m.get('name'): cerr(w, '이름이 비었습니다')
            if m.get('grade') not in GRADES: cerr(w, '처음 등장 등급이 잘못되었습니다')
            for k in ('hp', 'atk', 'def', 'scale'):
                if k == 'def' and k not in m: m[k] = 0
                if not isinstance(m.get(k), int) or m.get(k) < 0: cerr(w, f'{k} 값 {m.get(k)} 는 0 이상 정수여야 합니다')
            if m.get('hp') == 0: cerr(w, '체력이 0입니다')
            for d in m.get('drops', []):
                if d not in mat_ids: cerr(w, f'떨어뜨리는 소재 {d} 가 소재 목록에 없습니다')
        for m in mats:
            w = f"소재 {m.get('id')}({m.get('name')})"
            if m.get('grade') not in GRADES: cerr(w, f"등급 '{m.get('grade')}' 이 잘못되었습니다")
            if m.get('line') not in MAT_LINES: cerr(w, f"계열 '{m.get('line')}' 을 모릅니다")
            if not m.get('name'): cerr(w, '이름이 비었습니다')
        food_keys = {}
        reward_mats = {r.get('m') for q in (cd.get('quests') or []) for r in (q.get('rewards') or [])}
        for it in items:
            w = f"{it.get('kind')} {it.get('id')}({it.get('name')})"
            if it.get('kind') not in ('food', 'gear', 'potion'): cerr(w, '종류는 food·gear·potion 중 하나여야 합니다')
            if it.get('grade') not in GRADES: cerr(w, '등급이 잘못되었습니다')
            for r in it.get('recipe', []):
                if r.get('m') and r['m'] not in mat_ids: cerr(w, f"조합법 재료 {r['m']} 이 소재 목록에 없습니다")
            if not it.get('recipe'): cwarn(w, '조합법이 없습니다')
            if it.get('kind') == 'food':   # 요리 규칙: 소재 각 1개, 1~3종, 다른 요리와 조합 중복 금지 (docs/design/cooking.md)
                ms = [r.get('m') for r in it.get('recipe', []) if r.get('m')]
                if len(ms) != len(set(ms)): cerr(w, '같은 소재가 두 번 들어 있습니다 (요리는 소재 각 1개)')
                if len(ms) > 3: cerr(w, '요리 재료는 최대 3종입니다')
                if any(int(r.get('n', 1)) != 1 for r in it.get('recipe', [])): cwarn(w, '요리 재료 수량은 1로 계산됩니다')
                key = '+'.join(sorted(ms))
                if key and key in food_keys: cerr(w, f'{food_keys[key]} 과 조합법이 같습니다')
                food_keys[key] = it.get('name')
                for m in ms:
                    if m in mat_ids and m not in reward_mats: cwarn(w, f'재료 {m} 을 주는 퀘스트가 없습니다')
                d = it.get('desc') or ''
                if d and not re.search(r'\d', d): cwarn(w, f"효과 '{d}' 를 해석할 수 없습니다 ('능력치 +n' 꼴, 수치 없는 효과는 능력치 버프 없음)")
            if it.get('kind') == 'gear':
                if it.get('gtype') not in GEAR_TYPES: cerr(w, f"장비 종류 '{it.get('gtype')}' 를 모릅니다 (편집기에서 종류를 고르세요)")
                for k, v in (it.get('stats') or {}).items():
                    if str(k) not in '01234' or not isinstance(v, int) or v < 0: cerr(w, f'판정 능력치 {k}:{v} 가 잘못되었습니다 (0~4 번호, 0 이상 정수)')
                for k in ('atk', 'def', 'mdef', 'hp', 'mp', 'luck', 'price'):
                    v = it.get(k, 0)
                    if not isinstance(v, int) or v < 0: cerr(w, f'{k} 값 {v} 는 0 이상 정수여야 합니다')
        for t in QTYPE_KEYS:
            for g in GRADES:
                if f'q_{t}_{g}' not in qids: cerr('quests', f'기본 의뢰 q_{t}_{g} 이 없습니다 (35칸은 지울 수 없음)')
        byid = {q.get('id'): q for q in quests}
        out_q = []
        for q in quests:
            qid = q.get('id'); w = f"퀘스트 {qid}({q.get('name')})"
            if q.get('grade') not in GRADES: cerr(w, '등급이 잘못되었습니다'); continue
            gi = GRADES.index(q['grade'])
            if q.get('cat') not in QCATS: cerr(w, f"분류 '{q.get('cat')}' 을 모릅니다")
            if q.get('line') and q['line'] not in QTYPE_KEYS: cerr(w, f"유형 '{q['line']}' 을 모릅니다")
            if not q.get('name'): cerr(w, '이름이 비었습니다')
            board = q.get('core') or q.get('cat') in ('req', 'res')
            on_board = bool(q.get('core')) or (q.get('cat') == 'res' and q.get('line') in QTYPE_KEYS)   # 게시판 후보 (같은 칸 중 무작위)
            if q.get('cat') == 'res' and not q.get('core') and not on_board: cwarn(w, '분류가 리소스인데 유형이 없어 게시판에 나오지 않습니다')
            # 보상 소재
            rw = q.get('rewards', [])
            for r in rw:
                if not r.get('m'): cwarn(w, '소재를 고르지 않은 보상이 있습니다 (무시됨)')
                elif r['m'] not in mat_ids: cerr(w, f"보상 소재 {r['m']} 이 소재 목록에 없습니다")
                if not (0 <= float(r.get('p', 0)) <= 100): cerr(w, '보상 확률은 0~100 이어야 합니다')
                if r.get('role') not in ROLES: cerr(w, f"보상 구분 '{r.get('role')}' 을 모릅니다")
            ms = [r['m'] for r in rw if r.get('m')]
            if len(ms) != len(set(ms)): cerr(w, '같은 보상 소재가 두 줄 이상 있습니다')
            if not ms: cwarn(w, '보상 소재가 없습니다')
            # 미니 뷰
            v = q.get('view') or {}; d = v.get('delta', 0)
            if v.get('region') and v['region'] not in REGIONS: cerr(w, f"배경 지역 '{v['region']}' 을 모릅니다")
            if not (R['dMin'] <= d <= R['dMax']): cwarn(w, f'기간 변화 {d}주가 계수의 한도({R["dMin"]}~{R["dMax"]})를 벗어납니다')
            c = dur_calc(R, gi, d)
            if c is None: cerr(w, f'소요 기간이 1주보다 짧아집니다 (기간 변화 {d})'); continue
            ens = v.get('enemies', [])
            if len(ens) > 3: cerr(w, '적은 최대 3줄입니다')
            for i, e in enumerate(ens, 1):
                if e.get('mon'):
                    if e['mon'] not in MON: cerr(w, f"적 {i}번 몬스터 {e['mon']} 이 몬스터 목록에 없습니다")
                    elif GRADES.index(MON[e['mon']].get('grade', 'F')) > gi: cwarn(w, f"적 {i}번 {MON[e['mon']].get('name')} 은 {MON[e['mon']].get('grade')}급 몬스터인데 더 낮은 등급 퀘스트에 나옵니다")
                elif not e.get('name'): cerr(w, f'적 {i}번 몬스터를 고르지 않았습니다')
                if int(e.get('count', 0)) < 1: cerr(w, f'적 {i}번 수는 1 이상이어야 합니다')
            # 판정·보상 (null = 자동값)
            j = q.get('judge') or {}
            auto = {'ref': hround(c['ref'] * (balance['quest']['bossMult'] if j.get('boss') else 1), 1), 'death': c['death'], 'reward': c['reward'],
                    'fameS': balance['fame']['succ'][gi], 'fameF': balance['fame']['fail'][gi], 'trustS': TRUST_S, 'trustF': TRUST_F}
            fin, over = {}, []
            for k, a in auto.items():
                x = j.get(k)
                if x is None or x == '': fin[k] = a
                else:
                    try: x = float(x)
                    except (TypeError, ValueError): cerr(w, f'{k} 직접 입력값이 숫자가 아닙니다'); x = a
                    if x < 0: cerr(w, f'{k} 직접 입력값이 음수입니다')
                    if k == 'death' and x > 1: cerr(w, '사망률 직접 입력값이 100%를 넘습니다')
                    fin[k] = x; over.append(k)
            stats = None
            if j.get('smode') == 'manual' and j.get('stats'):
                stats = sorted(set(int(k) for k in j['stats']))
                if any(k < 0 or k > 4 for k in stats): cerr(w, '요구 능력치 번호는 0~4 (힘·민첩·지력·정신·기교) 이어야 합니다')
                ti = QTYPE_KEYS.index(q['line']) if q.get('line') in QTYPE_KEYS else -1
                if ti >= 0 and ti not in stats: cwarn(w, f'유형 대표 능력치({STATS[ti]})가 요구 능력치에 없습니다')
            # 등장 조건
            cnd = q.get('cond') or {}
            if not board:
                if cnd.get('minGrade') and cnd['minGrade'] not in GRADES: cerr(w, '길드 등급 조건이 잘못되었습니다')
                for p in cnd.get('prereq', []):
                    if p not in byid: cerr(w, f'선행 퀘스트 {p} 이 없습니다')
                    elif byid[p].get('core'): cerr(w, f'기본 의뢰 {p} 는 선행 퀘스트가 될 수 없습니다 (반복 의뢰)')
                seen_l, stack = set(), list(cnd.get('prereq', []))
                while stack:
                    p = stack.pop()
                    if p == qid: cerr(w, '선행 퀘스트가 돌고 돌아 자기 자신으로 옵니다 (영원히 등장하지 않음)'); break
                    if p in seen_l or p not in byid: continue
                    seen_l.add(p); stack += (byid[p].get('cond') or {}).get('prereq', [])
                if q.get('cat') == 'sub' and cnd.get('hidden') and not cnd.get('rumor'): cwarn(w, '히든 서브인데 소문 문구가 비었습니다')
            # 대사
            tk = q.get('talk') or {}
            for k in TALK_KEYS:
                t = tk.get(k) or {}
                if t.get('mode') == 'line':
                    if t.get('face') not in FACES: cerr(w, f'{k} 대사 표정이 잘못되었습니다')
                    if not t.get('text'): cwarn(w, f'{k} 한 줄 대사가 비었습니다')
                    elif len(t['text']) > 90: cwarn(w, f'{k} 대사가 90자를 넘습니다')
                elif t.get('mode') == 'scene' and not t.get('scene'): cwarn(w, f'{k} 대화씬 ID가 비었습니다')
            out_q.append({'id': qid, 'name': q.get('name', ''), 'cat': q.get('cat'), 'grade': q['grade'], 'type': QTYPE_KEYS.index(q['line']) if q.get('line') in QTYPE_KEYS else -1,
                          'core': bool(q.get('core')), 'board': on_board, 'client': q.get('client', ''), 'notice': q.get('notice', ''), 'tip': q.get('tip', ''),
                          'region': v.get('region') or '', 'weeks': c['weeks'], 'delta': d,
                          'enemies': [{'mon': e.get('mon', ''), 'name': MON.get(e.get('mon'), {}).get('name', e.get('name', '')),
                                       'count': (int(e.get('count', 1)) if e.get('boss') else dur_calc(R, gi, d, int(e.get('count', 1)))['mon']),
                                       'boss': bool(e.get('boss')), 'img': MON.get(e.get('mon'), {}).get('img', e.get('img', '')),
                                       'hp': MON.get(e.get('mon'), {}).get('hp', 0), 'atk': MON.get(e.get('mon'), {}).get('atk', 0), 'def': MON.get(e.get('mon'), {}).get('def', 0),
                                       'scale': MON.get(e.get('mon'), {}).get('scale', 100)} for e in ens],
                          'stats': stats, 'boss': bool(j.get('boss')), **{k: (round(x, 4) if isinstance(x, float) else x) for k, x in fin.items()}, 'override': over,
                          'cond': None if board else {'route': cnd.get('route', 'office'), 'minGrade': cnd.get('minGrade') or q['grade'], 'prereq': cnd.get('prereq', []),
                                                     'fame': cnd.get('fame'), 'trust': cnd.get('trust'), 'hidden': bool(cnd.get('hidden')), 'rumor': cnd.get('rumor', ''),
                                                     'near': cnd.get('near', ''), 'reappear': cnd.get('reappear', 8)},
                          'talk': {k: tk[k] for k in TALK_KEYS if (tk.get(k) or {}).get('mode') in ('line', 'scene')},
                          'rewards': [{'m': r['m'], 'role': r.get('role'), 'p': r.get('p')} for r in rw if r.get('m')]})
        # 공급처가 한 곳뿐인 부 소재 (경고, 식재료 제외)
        main_of = lambda q: next((r['m'] for r in q.get('rewards', []) if r.get('role') == '주' and r.get('m')), '')
        pool = [q for q in out_q if q['board']]
        # (2026-11-03) 같은 칸 주 소재 일치 경고는 없앰: 칸의 퀘스트끼리 서로의 주 소재를 부 소재로 주는 구조
        mains, subs = set(), {}
        mline = {m.get('id'): m.get('line') for m in mats}
        for q in pool:
            for r in q['rewards']:
                if r['role'] == '주': mains.add(r['m'])
                else: subs.setdefault(r['m'], []).append(q['id'])
        for m, ids in subs.items():
            if len(ids) == 1 and m not in mains and mline.get(m) != 'food': cwarn('quests', f'부 소재 {m} 은 게시판 퀘스트 {ids[0]} 한 곳에서만 나옵니다 (구하기 어려울 수 있음)')
        content = {'rules': R, 'materials': [{k: m.get(k) for k in ('id', 'name', 'grade', 'line', 'core', 'desc', 'icon')} for m in mats],
                   'items': [{**{k: it.get(k) for k in ('id', 'kind', 'name', 'grade', 'desc', 'tip', 'recipe', 'icon')},
                              **({'gtype': it.get('gtype'), 'slot': GEAR_TYPES.get(it.get('gtype'), ''), 'stats': {int(k): v for k, v in (it.get('stats') or {}).items()},
                                  **{k: it.get(k, 0) for k in ('atk', 'def', 'mdef', 'hp', 'mp', 'luck', 'price')}, 'effect': it.get('effect', '')} if it.get('kind') == 'gear' else {})}
                             for it in items],
                   'monsters': [{k: m.get(k) for k in ('id', 'name', 'grade', 'kind', 'hp', 'atk', 'def', 'img', 'scale', 'drops', 'desc', 'tip')} for m in mons],
                   'enhance': ENH,      # 강화 결과 = 기본값 + round(기본값 × enhance[n-1] / 100) (반올림, 편집기와 같음)
                   'quests': out_q}

# ---------- 기억 대화 세트 (2026-11-18, docs/design/proposal_adv_memory_v1.md 3-2) ----------
# 세트 = 말 걸기 · 대답 · 맺음을 함께 쓴 묶음 (꼬이지 않게). 기억 칸 = 종류 + 세트 조건, 조건 칸 = 줄을 고르는 태그
TM_KINDS = ['win_big', 'fail', 'hurt', 'saved', 'gift', 'grow', 'nomin', 'qlv']
TM_TOGETHER = {'win_big', 'fail', 'hurt', 'saved', 'qlv'}   # 듣는 사람도 함께 겪을 수 있는 기억
TM_SETCOND = {'mon', 'late', '!late', 'fz', '!fz', 'got', 'gave', 'lv', 'grade', 'class', 'yes', 'no', '@bold', '@careful', '@calm', '@jon', '@ban', '@together', '@new', '@good', '@bad'}   # @… = 좁은 세트 (그 조합에서만, 생성기 talk_gen.html 이 만듦)
TM_TAGS = {'bold', 'careful', 'calm', 'jon', 'ban', 'together', 'new', 'good', 'bad'}
TM_VARS = {'a', 'b', 'q', 'mon', 'with', 'weeks', 'giver', 'part', 'g', 'lv', 'cls'}
talk_mem = {}
if os.path.exists(os.path.join(DATA, 'talk_mem.csv')):
    sets = {}
    for ln, r in read('talk_mem.csv', ['세트', '기억', '역할', '조건', '대사', '메모']):
        sid, mem, role, tags, line = r['세트'], r['기억'].split(), r['역할'], r['조건'].split(), r['대사']
        if not sid or not mem: err('talk_mem.csv', ln, '세트 · 기억 칸이 비었습니다'); continue
        if mem[0] not in TM_KINDS: err('talk_mem.csv', ln, f"기억 '{mem[0]}' 을 모릅니다 ({' '.join(TM_KINDS)})"); continue
        bad_c = [c for c in mem[1:] if c not in TM_SETCOND]
        if bad_c: err('talk_mem.csv', ln, f"세트 조건 {bad_c} 을 모릅니다 ({' '.join(sorted(TM_SETCOND))})")
        if role not in ('open', 'reply', 'close'): err('talk_mem.csv', ln, f"역할 '{role}' 은 open reply close 중 하나여야 합니다"); continue
        bad_t = [t for t in tags if t not in TM_TAGS]
        if bad_t: err('talk_mem.csv', ln, f"조건 태그 {bad_t} 을 모릅니다 ({' '.join(sorted(TM_TAGS))})")
        if not line: err('talk_mem.csv', ln, '대사가 비었습니다'); continue
        for v in re.findall(r'\{(\w+)(?::[^}]+)?\}', line):
            if v not in TM_VARS: err('talk_mem.csv', ln, f"{{{v}}} 는 쓸 수 없습니다 ({' '.join(sorted(TM_VARS))})")
        S_ = sets.setdefault(sid, {'id': sid, 'kind': mem[0], 'cond': mem[1:], 'open': [], 'reply': [], 'close': []})
        if S_['kind'] != mem[0] or S_['cond'] != mem[1:]: err('talk_mem.csv', ln, f'세트 {sid} 안에서 기억 칸이 다릅니다')
        S_[role].append([tags, line])
    def covers(rows, need):   # need 태그를 모두 만족하는 줄이 있는가 (태그 없는 축은 아무 값이나 됨, 관계 태그 줄은 제외)
        groups = [{'bold', 'careful', 'calm'}, {'jon', 'ban'}, {'together', 'new'}]
        for tg, _ in rows:
            if 'good' in tg or 'bad' in tg: continue
            if all((not (set(tg) & g)) or (n in tg) for n in need for g in groups if n in g): return True
        return False
    for sid, S_ in sets.items():
        if any(c.startswith('@') for c in S_['cond']):   # 좁은 세트: 조합이 정해져 있어 빠진 경우 검사를 하지 않음 (말 걸기 · 대답은 있어야 함)
            if not S_['open'] or not S_['reply']: err('talk_mem.csv', '-', f'세트 {sid}: 말 걸기 · 대답이 있어야 합니다')
            talk_mem.setdefault(S_['kind'], []).append({k: S_[k] for k in ('id', 'cond', 'open', 'reply', 'close')}); continue
        tg_states = ['new', 'together'] if S_['kind'] in TM_TOGETHER else ['new']
        for st_ in ('bold', 'careful', 'calm'):
            for t_ in tg_states:
                if not covers(S_['open'], [st_, t_]): err('talk_mem.csv', '-', f'세트 {sid}: 말 걸기에 {st_} · {t_} 경우가 없습니다')
        for v_ in ('jon', 'ban'):
            for t_ in tg_states:
                if not covers(S_['reply'], [v_, t_]): err('talk_mem.csv', '-', f'세트 {sid}: 대답에 {v_} · {t_} 경우가 없습니다')
        talk_mem.setdefault(S_['kind'], []).append({k: S_[k] for k in ('id', 'cond', 'open', 'reply', 'close')})

# ---------- 농담 주고받기 세트 (2026-11-19, docs/design/drafts/농담_주고받기_초안_2026-11-19.md) ----------
# 한 줄 = 세트의 대사 1줄. 세트 · 제목 · 종류(light 가벼움 / mem 기억 놀림 / three 세 사람) · 자리(table idle board depart return_ok …, 띄어 여러 개)
# A · B · C = 말투(bold careful friendly loner plain, C는 세 사람 세트만) · 사이(good 단짝 / bad 서먹 / 비움 = 아무나)
# 기억 = "주인(A/B) 종류 조건…" (예: B fail late · A saved gave together) — 그 기억이 있을 때만 나옴 · 누가(A/B/C) · 대사 · 감정
JK_SITS = {'table', 'idle', 'board', 'depart', 'return_ok', 'return_fail'}
JK_MEMC = {'mon', 'late', 'got', 'gave', 'lv', 'grade', 'yes', 'no', 'together'}
JK_VARS = {'a', 'b', 'c', 'q', 'mon', 'giver', 'part', 'g', 'lv'}
talk_joke = []
if os.path.exists(os.path.join(DATA, 'talk_joke.csv')):
    jk = {}
    for ln, r in read('talk_joke.csv', ['세트', '제목', '종류', '자리', 'A', 'B', 'C', '사이', '기억', '누가', '대사', '감정']):
        sid = r['세트']
        if not sid: err('talk_joke.csv', ln, '세트 칸이 비었습니다'); continue
        if r['종류'] not in ('light', 'mem', 'three'): err('talk_joke.csv', ln, "종류는 light · mem · three 중 하나여야 합니다"); continue
        sits = r['자리'].split()
        if not sits or any(x not in JK_SITS for x in sits): err('talk_joke.csv', ln, f"자리 '{r['자리']}' 는 {' '.join(sorted(JK_SITS))} 중에서 고릅니다")
        for k in ('A', 'B') + (('C',) if r['종류'] == 'three' else ()):
            if r[k] not in TONES: err('talk_joke.csv', ln, f"{k} 말투 '{r[k]}' 는 {' '.join(TONES)} 중 하나여야 합니다")
        if r['사이'] not in ('', 'good', 'bad'): err('talk_joke.csv', ln, "사이는 good · bad · 비움 중 하나여야 합니다")
        mem = r['기억'].split()
        if r['종류'] == 'mem':
            if len(mem) < 2 or mem[0] not in ('A', 'B') or mem[1] not in TM_KINDS or any(c not in JK_MEMC for c in mem[2:]):
                err('talk_joke.csv', ln, f"기억 '{r['기억']}' 은 '주인(A/B) 종류({' '.join(TM_KINDS)}) 조건…' 모양이어야 합니다"); continue
        if r['누가'] not in ('A', 'B', 'C') or (r['누가'] == 'C' and r['종류'] != 'three'): err('talk_joke.csv', ln, "누가는 A · B (세 사람 세트는 C도) 중 하나여야 합니다"); continue
        if not r['대사']: err('talk_joke.csv', ln, '대사가 비었습니다'); continue
        if r['감정'] and r['감정'] not in EMO_KINDS: err('talk_joke.csv', ln, f"감정 '{r['감정']}' 은 비움 또는 {' '.join(EMO_KINDS)} 중 하나여야 합니다")
        for v in re.findall(r'\{(\w+)(?::[^}]+)?\}', r['대사']):
            if v not in JK_VARS: err('talk_joke.csv', ln, f"{{{v}}} 는 쓸 수 없습니다 ({' '.join(sorted(JK_VARS))})")
        S_ = jk.get(sid)
        if not S_:
            S_ = jk[sid] = {'id': sid, 'title': r['제목'], 'kind': r['종류'], 'sit': sits, 'tone': [r['A'], r['B']] + ([r['C']] if r['종류'] == 'three' else []), 'rel': r['사이'], 'mem': mem, 'lines': []}
            talk_joke.append(S_)
        S_['lines'].append(['ABC'.index(r['누가']), r['대사'], r['감정']])
    for S_ in talk_joke:
        if len(S_['lines']) < 2: err('talk_joke.csv', '-', f"세트 {S_['id']}: 2줄 이상이어야 합니다")
        if S_['lines'][0][0] != 0: err('talk_joke.csv', '-', f"세트 {S_['id']}: 첫 줄은 A가 말해야 합니다")

# ---------- 튜토리얼 대사 (2026-11-18, docs/design/튜토리얼.md) ----------
# 번호(FT0001…) · 구간(1, 2… = 화면 안내로 끊기는 묶음) · 순서 · 화자(리나 · {전사} · {모험가} · 대장장이…) · 표정(리나만) · 대사
tutorial = {}
if os.path.exists(os.path.join(DATA, 'tutorial.csv')):
    for ln, r in read('tutorial.csv', ['번호', '구간', '순서', '화자', '표정', '대사', '메모']):
        tid = r['번호']
        if not re.match(r'^[FEDCBAS][TMS]\d{4}$', tid): err('tutorial.csv', ln, f"번호 '{tid}' 는 (등급)(유형)(4자리) 모양이어야 합니다 (예: FT0001)"); continue
        if not r['대사']: err('tutorial.csv', ln, '대사가 비었습니다'); continue
        if r['화자'] == '리나' and r['표정'] not in FACES: err('tutorial.csv', ln, f"리나 표정 '{r['표정']}' 은 {' '.join(FACES)} 중 하나여야 합니다")
        for v in re.findall(r'\{([^}]+)\}', r['대사'] + r['화자']):
            if v not in (('방향', '주', '레벨') if re.match(r'^FT004\d$', tid) else ('전사', '모험가')): err('tutorial.csv', ln, f"{{{v}}} 는 쓸 수 없습니다 (전사 · 모험가 / FT004x는 방향 · 주 · 레벨)")   # 198절 사: 새 침공의 대사
        try: part, order = int(r['구간']), float(r['순서'])
        except ValueError: err('tutorial.csv', ln, '구간 · 순서는 숫자여야 합니다'); continue
        tutorial.setdefault(tid, {}).setdefault(part, []).append((order, {'name': r['화자'], 'face': r['표정'], 'text': r['대사']}))
    tutorial = {k: [[x for _, x in sorted(v[p_], key=lambda t: t[0])] for p_ in sorted(v)] for k, v in tutorial.items()}

# ---------- 결과 ----------
for w_ in warns: print('  경고:', w_)
if errors:
    print(f'오류 {len(errors)}건 — 파일을 만들지 않았습니다.')
    for e in errors: print('  -', e)
    sys.exit(1)
data = {'balance': balance, 'questTypes': qtypes, 'names': names, 'meals': meals, 'skills': skills, 'speech': speech, 'dialog': dialog, 'tutorial': tutorial, 'talkMem': talk_mem, 'talkJoke': talk_joke, 'quirks': quirks, 'dungeons': dungeons}
if content is not None: data['content'] = content       # 편집기 데이터가 없으면 넣지 않음 (게임은 balance 값만 씀)
# 새 의뢰의 틀 · 몬스터 표 (2026-11-27 바닥 공사 4 · 명세 ③-A · 덧붙임 16장). prototype/tools/node_amounts.js --write 가 만든 data/quest_frames_F.json.
#   편집기 파일(collegium_data.json) 밖에 둠 — 편집기가 다시 저장할 때 모르는 키를 지우지 않게 (빈 곳 11). 게임은 5번(퀘스트)부터 씀
_qf = os.path.join(DATA, 'quest_frames_F.json')
if os.path.exists(_qf):
    _f = json.load(open(_qf, encoding='utf-8'))
    _mons, _ferr = _f.get('monsters') or {}, []
    _qids = {q.get('id') for q in (content or {}).get('quests', [])} if content is not None else None
    for _k, _m in _mons.items():
        if len(_m.get('st') or []) != 5: _ferr.append(f'몬스터 {_k}: 능력치가 다섯이 아닙니다')
        if (_m.get('atkBase') or 0) < 0: _ferr.append(f'몬스터 {_k}: atkBase가 음수입니다')
    _seen = set()
    for _fr in _f.get('frames') or []:
        _id = _fr.get('id')
        if _id in _seen: _ferr.append(f'틀 {_id}: 아이디가 겹칩니다')
        _seen.add(_id)
        if _qids is not None and _id not in _qids: _ferr.append(f'틀 {_id}: collegium_data.json의 퀘스트에 없습니다')
        if len(_fr.get('lv') or []) != 3: _ferr.append(f'틀 {_id}: 레벨이 셋이 아닙니다')
        for _cells in _fr.get('lv') or []:
            for _c in _cells:
                if _c.get('k') == 'M' and (_c.get('mon') not in _mons or (_c.get('boss') and _c['boss'] not in _mons)): _ferr.append(f'틀 {_id}: 몬스터 {_c.get("mon")} · {_c.get("boss")} 가 표에 없습니다')
                if _c.get('k') == 'W' and _c.get('stat') not in (0, 1, 2, 3, 4): _ferr.append(f'틀 {_id}: 일 칸의 능력치가 0 ~ 4가 아닙니다')
    if _ferr:
        print(f'오류 {len(_ferr)}건 (quest_frames_F.json) — 파일을 만들지 않았습니다.')
        for e in _ferr: print('  -', e)
        sys.exit(1)
    data['frames'] = {'monsters': _mons, 'frames': _f.get('frames') or [], 'base': _f.get('base') or [], 'bosses': _f.get('bosses') or [], 'fleeBase': _f.get('fleeBase'), 'lvMul': _f.get('lvMul'), 'monLv': _f.get('monLv'), 'chest': _f.get('chest')}   # 70절 · 72절: 종이의 Lv 배수(갈래마다의 공격) · 상자의 양
    if _f.get('req'): data['frames']['req'] = _f.get('req')   # 81절: 찾기 리퀘스트 · 승급 시험의 일 칸의 양 (node_amounts.js --req --write)
    print(f'새 의뢰의 틀 {len(data["frames"]["frames"])}개 · 몬스터 {len(_mons)}종')
# 로비 배치 칸 (2026-11-12, tools/lobby_grid_editor.html 로 칠한 값). 없으면 게임은 모든 바닥 칸을 놓기 가능으로 봄
_lg = os.path.join(DATA, 'lobby_grid.json')
if os.path.exists(_lg):
    _g = json.load(open(_lg, encoding='utf-8-sig'))
    if len(_g.get('floor', [])) != 14 or any(len(r) != 14 for r in _g['floor']) or len(_g.get('wallL', [])) != 14 or len(_g.get('wallR', [])) != 14: print('  경고: lobby_grid.json 이 바닥 14×14·벽 14칸 형식이 아니라 넣지 않았습니다')
    else: data['lobbyGrid'] = {'floor': _g['floor'], 'wallL': _g['wallL'], 'wallR': _g['wallR']}
# 로비의 지도 (2026-12-08 개발 92절 · 원정의 시계 원-6): 문 · 줄 · 서성이는 자리 · 자리의 셈 · 걷는 빠르기 · 응대의 박자 — 규칙과 화면이 함께 읽음 (배치 편집기가 쓰는 lobby_grid.json과 따로 둠 — 편집기가 저장할 때 모르는 칸을 지우므로)
_lm = os.path.join(DATA, 'lobby_map.json')
if os.path.exists(_lm):
    _m = json.load(open(_lm, encoding='utf-8-sig')); _m.pop('note', None)
    _need = ['corners', 'doorOut', 'doorIn', 'line0', 'lineStep', 'lineMax', 'loiter', 'seatAp', 'apClamp', 'walkPx', 'standUp', 'serve', 'serveUp', 'greet']
    _miss = [k for k in _need if k not in _m]
    if _miss: print('  오류: lobby_map.json에 없는 칸', _miss); sys.exit(1)
    data['lobbyMap'] = _m
# 마을 민가 자리 (2026-11-13, tools/town_editor.html 로 배치한 data/town_houses.csv). [house_id, gx, gy, w, d, 등장 단계(1~5), 지붕색(0~3)]
_th = os.path.join(DATA, 'town_houses.csv')
if os.path.exists(_th):
    _rows = []
    for _r in csv.DictReader(open(_th, encoding='utf-8-sig')):
        try: _rows.append([int(_r['house_id']), int(_r['gx']), int(_r['gy']), int(_r['w']), int(_r['d']), int(_r['등장_단계']), int(_r.get('지붕색(0~3)') or 0)])
        except (KeyError, ValueError): print('  경고: town_houses.csv 의 한 줄을 읽지 못해 건너뜁니다:', dict(_r))
    data['townHouses'] = sorted(_rows, key=lambda r: (r[5], r[0]))
# 서브 퀘스트(리퀘스트) (2026-11-16, docs/design/sub_quest_F_v1.md · nomination_v1.md): data/named_quests.csv + data/quest_lines.csv
_nq = os.path.join(DATA, 'named_quests.csv')
if os.path.exists(_nq):
    import re as _re
    _ST = {'str': 0, 'dex': 1, 'int': 2, 'wis': 3, 'tec': 4}
    _TYPES = ('hunt', 'search', 'deliver', 'donate', 'install', 'town', 'wish'); _SEAS = ('spring', 'summer', 'autumn', 'winter'); _RISK = {'': 0, 'low': 0, 'mid': 1, 'high': 2}
    _UNL = ('table', 'plant', 'boardDeco', 'locker', 'banner', 'bench', 'map', 'fireplace', 'trophy'); _OWN = ('', 'any', 'social40', 'calm65', 'wild8', 'w_r0', 'w_r1', 'w_r2', 'w_s0', 'w_s1', 'w_s2', 'w_c0', 'w_c1', 'w_c2')   # 60절 바람: 그 사람의 성향 · 씀씀이 · 사교
    _mats = {m['id'] for m in content['materials']} if content else set(); _mons = {m['name']: m for m in content['monsters']} if content else {}
    def _pairs(sv, f, ln, col):
        o = {}
        for part in [x for x in sv.split(';') if x.strip()]:
            k, _, v = part.partition(':'); k = k.strip()
            try: o[k] = int(v)
            except ValueError: err(f, ln, f"{col} 의 '{part}' 는 이름:정수 여야 합니다"); continue
        return o
    _i = lambda v: int(v) if v.strip() else 0
    nq, _ids = [], set()
    for _ln, _r in enumerate(csv.DictReader(open(_nq, encoding='utf-8-sig')), start=2):
        f = 'named_quests.csv'; qid = (_r.get('id') or '').strip()
        if not qid: continue
        if qid in _ids: err(f, _ln, f'id {qid} 가 두 번 나옵니다'); continue
        _ids.add(qid)
        ty = _r['type'].strip()
        if ty not in _TYPES: err(f, _ln, f"type '{ty}' 은 {' '.join(_TYPES)} 중 하나여야 합니다"); continue
        seas = [x for x in _r['season'].split('|') if x.strip()]
        for x in seas:
            if x not in _SEAS: err(f, _ln, f"season '{x}' 을 모릅니다")
        cond = []
        for part in [x.strip() for x in _r['cond'].split(';') if x.strip()]:
            m = _re.match(r'^([A-Za-z_.0-9]+)(>=|=)([^*]+)(?:\*(\d+))?$', part)
            if not m: err(f, _ln, f"cond '{part}' 형식이 틀렸습니다 (예: pop>=200, done=id, lv>=5*2)"); continue
            k, op, v, n = m.group(1), m.group(2), m.group(3).strip(), int(m.group(4) or 1)
            if k.startswith('mat.') and content and k[4:] not in _mats: err(f, _ln, f"cond 의 소재 '{k[4:]}' 가 없습니다")
            if k.startswith('stat.') and k[5:] not in _ST: err(f, _ln, f"cond 의 능력치 '{k[5:]}' 는 {' '.join(_ST)} 중 하나")
            cond.append([k, op, v if k == 'done' else int(v), n])
        if _r['owner'].strip() not in _OWN: err(f, _ln, f"owner '{_r['owner']}' 을 모릅니다")
        party = [int(x) for x in _r['party'].split('-')] if _r['party'].strip() else None
        if ty in ('hunt', 'search') and not party: err(f, _ln, '지명형(hunt · search)은 party(예: 2-3)가 필요합니다')
        rq = _r['req'].strip(); req = None
        if rq == 'owner': req = [-1, 0]
        elif rq:
            k, _, v = rq.partition(':')
            if k == 'core': req = [-2, int(v)]   # 주력 능력치(직업 무관) 값 이상
            elif k not in _ST: err(f, _ln, f"req '{rq}' 는 능력치:값 (예: str:18) · core:값(주력 능력치) · owner")
            else: req = [_ST[k], int(v)]
        foes = []
        for part in [x for x in _r['foes'].split('|') if x.strip()]:
            if part.startswith('B:'):
                _, base, nm = part.split(':'); mo = _mons.get(base)
                if content and not mo: err(f, _ln, f"foes 의 몬스터 '{base}' 가 없습니다"); continue
                foes.append({'mon': mo['id'] if mo else '', 'base': base, 'name': nm, 'count': 1, 'boss': True})
            else:
                m = _re.match(r'^(.+)x(\d+)$', part); mo = _mons.get(m.group(1)) if m else None
                if not m or (content and not mo): err(f, _ln, f"foes '{part}' 는 몬스터x수 여야 합니다"); continue
                foes.append({'mon': mo['id'] if mo else '', 'base': m.group(1), 'name': m.group(1), 'count': int(m.group(2)), 'boss': False})
        if ty == 'hunt' and not foes: err(f, _ln, '전투(hunt)는 foes 가 필요합니다')
        cm, rm = _pairs(_r['cost_mat'], f, _ln, 'cost_mat'), _pairs(_r['rw_mat'], f, _ln, 'rw_mat')
        for k in list(cm) + list(rm):
            if content and k not in _mats: err(f, _ln, f"소재 '{k}' 가 없습니다")
        if _r['rw_unlock'].strip() and _r['rw_unlock'].strip() not in _UNL: err(f, _ln, f"rw_unlock '{_r['rw_unlock']}' 을 모릅니다")
        at = _r['rw_attach'].strip(); att = None
        if at:
            w, _, v = at.partition(':')
            if w not in ('owner', 'party', 'all'): err(f, _ln, f"rw_attach '{at}' 는 owner/party/all:정수")
            else: att = [w, int(v)]
        nq.append({'id': qid, 'no': _i(_r['no']), 'name': _r['name'].strip(), 'giver': _r['giver'].strip(), 'npc': _r['npc'].strip(), 'type': ty, 'season': seas, 'cond': cond,
                   'owner': _r['owner'].strip(), 'goal': _r['goal'].strip(), 'party': party, 'weeks': _i(_r['weeks']) or 1, 'risk': _RISK.get(_r['risk'].strip(), 0), 'req': req, 'r': _i(_r['r']), 'foes': foes,
                   'cost': {'gold': _i(_r['cost_gold']), 'mats': cm, 'gold2': _i(_r['cost2_gold'])},
                   'rw': {'gold': _i(_r['rw_gold']), 'fame': _i(_r['rw_fame']), 'trust': _i(_r['rw_trust']), 'pop': _i(_r['rw_pop']), 'attach': att, 'mats': rm, 'unlock': _r['rw_unlock'].strip(), 'town': _r['rw_town'].strip(), 'extra': _pairs(_r['rw_extra'], f, _ln, 'rw_extra')},
                   'repeat': _r['repeat'].strip() or 'once', 'hint': _r['hint'].strip()})
    for q_ in nq:
        for c_ in q_['cond']:
            if c_[0] == 'done' and c_[2] not in _ids: errors.append(f"named_quests.csv {q_['id']}: cond done={c_[2]} 가 가리키는 퀘스트가 없습니다")
    ql = {}
    _qlp = os.path.join(DATA, 'quest_lines.csv')
    if os.path.exists(_qlp):
        for _ln, _r in enumerate(csv.DictReader(open(_qlp, encoding='utf-8-sig')), start=2):
            if not (_r.get('퀘스트') or '').strip(): continue
            if _r['퀘스트'] not in _ids: errors.append(f"quest_lines.csv {_ln}행: 퀘스트 '{_r['퀘스트']}' 가 named_quests.csv 에 없습니다"); continue
            ql.setdefault(_r['퀘스트'], {}).setdefault(_r['때'].strip(), []).append([int(_r['순서'] or 0), _r['화자'].strip(), _r['표정'].strip() or 'default', _r['대사'].strip()])
        for v in ql.values():
            for k in v: v[k] = [x[1:] for x in sorted(v[k], key=lambda x: x[0])]
    if errors:
        print(f'오류 {len(errors)}건 — 파일을 만들지 않았습니다.')
        for e in errors: print('  -', e)
        sys.exit(1)
    data['namedQuests'] = nq; data['questLines'] = ql
    print(f'서브 퀘스트 {len(nq)}개, 대사 {sum(len(x) for v in ql.values() for x in v.values())}줄')
print(f'검사 통과: 밸런스 {len(seen)}항목, 의뢰 종류 {len(qtypes)}, 이름 {len(names)}, 요리 {len(meals)}, 스킬 {len(skills)}, '
      f'말풍선 {sum(len(x) for e in speech["L"].values() for x in e.values()) + len(speech["rumor"]) + sum(len(x) for x in speech["lina"].values())}줄, 대화 {sum(len(v) for v in dialog.values())}줄, 농담 {len(talk_joke)}세트'
      + (f', 편집기 데이터: 소재 {len(content["materials"])}·아이템 {len(content["items"])}·몬스터 {len(content["monsters"])}·퀘스트 {len(content["quests"])}' if content else ', 편집기 데이터 없음(collegium_data.json)')
      + (f', 경고 {len(warns)}건' if warns else ''))
if '--check' in sys.argv: sys.exit(0)
body = json.dumps(data, ensure_ascii=False, separators=(',', ':'))
with open(OUT, 'w', encoding='utf-8', newline='\n') as fp:
    fp.write('/* 자동 생성 파일 — 직접 고치지 마세요.\n   data/*.csv · data/collegium_data.json 을 고친 뒤 `python prototype/tools/data_build.py` 로 다시 만듭니다. */\n')
    fp.write('(function (root) {\n  var D = ' + body + ';\n')
    fp.write("  if (typeof module !== 'undefined' && module.exports) module.exports = D;\n  if (root) root.GAME_DATA = D;\n")
    fp.write("})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));\n")
print('만듦:', os.path.relpath(OUT, ROOT))

# 아이콘을 게임 폴더로 복사: data/icons/*.png → prototype/assets/icons/ (배포는 prototype 폴더만 올라가므로)
if content is not None:
    import shutil
    src_dir, dst_dir = os.path.join(ROOT, 'data'), os.path.join(ROOT, 'assets')
    n_copy = n_miss = 0
    for o in content['materials'] + content['items']:
        rel = o.get('icon') or ''
        if not rel: continue
        src, dst = os.path.join(src_dir, rel), os.path.join(dst_dir, rel)
        if not os.path.exists(src): n_miss += 1; continue
        if os.path.exists(dst) and open(src, 'rb').read() == open(dst, 'rb').read(): continue
        os.makedirs(os.path.dirname(dst), exist_ok=True); shutil.copyfile(src, dst); n_copy += 1
    print(f'아이콘: 새로 복사 {n_copy}개' + (f', 파일 없음 {n_miss}개' if n_miss else '') + ' → prototype/assets/icons/')
