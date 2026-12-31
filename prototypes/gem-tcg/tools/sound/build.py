# PROTOTYPE - NOT FOR PRODUCTION
# Question: 영웅 2명의 자리를 바꿔 가며 상대 영웅 2명을 쓰러뜨리는 카드 대전이 재미있는가?
# Date: 2026-12-30
"""게임 효과음의 설계도. sfx-skill(MIT)의 도우미로 녹음(FSD50K, CC0)과 합성을 겹쳐 project.json을 쓴다.
쓰기: SFX_SKILL=<sfx-skill/skills/sound-effects> python3 build.py  (빈 작업 폴더에서)
     python3 $SFX_SKILL/scripts/sfx.py render project.json --output r1
     python3 $SFX_SKILL/scripts/sfx.py export r1 --target web --output web --formats wav,mp3
     python3 tools/sound/pack.py web js/sfx.js"""
import os, sys; sys.path.insert(0, os.environ['SFX_SKILL'] + '/scripts')
from sfxkit import *
D,V='fsd50k-dev','fsd50k-eval'
T=lambda f,*o,g=0,lib=None:[take(f,x,g,library=lib) for x in o]
def decay(l,a=.002):
    h=a+min(.045,l*.35); return [[0,0],[a,1],[h,1,'db'],[l*.92,.02,'lin'],[l,0]]   # 녹음의 가장 큰 순간을 지나서 줄인다
A=lambda a,l:[[0,0],[a,1],[l,0]]
W=[*T('66397',.015,.243,.462)]                       # 나무
SNAP=[*T('350879',.071,.170),*T('96131',.141,g=-2),*T('202544',.785,.929,.997,3.226,8.85)]   # 카드가 닿는 순간
def mar(t,n,g=0,l=.45): return rec(D,'130533',t,l,0,round((n-67.22)*100),g,env=decay(l,.001))
def bell(t,hz,l,g=0): return modal(t,l,hz,1400,ratios=[1,2.0,2.76,4.1],hardness=.45,gain=g,detune=4)
sl=lambda t,l,lo,hi,g,pk=.5:whoosh(t,l,lo,hi,gain=g,q=.8,color='pink',peak=pk)
X=[]
LOW={'commit':170,'denied':150,'dash':260,'card_out':300,'burn':230,'sp_fire':170,'sp_wind':170,'recall':220,'sp_shield':110,'stack_lay':150,'reveal':120,'card_draw':150,'place_l':75,'sp_cannon':70,'heavy':70}
EQ={'burn':{'high_shelf':{'hz':1500,'gain_db':6}},'sp_fire':{'high_shelf':{'hz':900,'gain_db':10}},'sp_shield':{'high_shelf':{'hz':900,'gain_db':7}},'sp_cannon':{'high_shelf':{'hz':800,'gain_db':7}},'heavy':{'high_shelf':{'hz':500,'gain_db':8}},'sp_muster':{'high_shelf':{'hz':900,'gain_db':5}},'sp_rally':{'peak':{'hz':1100,'gain_db':5,'q':.8}},'place_l':{'high_shelf':{'hz':700,'gain_db':4}},'hit_l':{'high_shelf':{'hz':700,'gain_db':4}},'evolve_east':{'high_shelf':{'hz':700,'gain_db':6}},'fade_out':{'high_shelf':{'hz':6500,'gain_db':-9}},'sp_blade':{'high_shelf':{'hz':6000,'gain_db':-6}},'dodge':{'high_shelf':{'hz':6000,'gain_db':-4}},'lose':{'peak':{'hz':700,'gain_db':6,'q':.7}},'finish':{'high_shelf':{'hz':900,'gain_db':6}},'crit':{'high_shelf':{'hz':6500,'gain_db':-4}}}
CUT={'card_draw':10,'card_out':9,'reveal':9,'settle':11,'stack_lay':7,'place_s':14,'place_m':13,'place_l':12,'dash':9,'hit_s':10,'hit_m':10,'hit_l':8,'guard':8,'dodge':7,'hero_fall':8,'round':10,'round_war':10,'heavy':9,'recall':5}
def s(i,cat,note,layers,n=3,db=0,chain=None,cents=28,**k):
    for L in layers:
        if L['source']['type']!='sample': L['gain_db']=round(L.get('gain_db',0)-CUT.get(i,0),1)
    e=dict(low_cut_hz=LOW.get(i,60)); e.update(EQ.get(i,{})); chain={'eq':e}
    X.append(sound(i,cat,note,layers,chain,variants=n,trim_db=db,vary={'pitch_cents':cents,'gain_db':1.0} if n>1 else {},**k))
U=dict(style=False)
# ---- 단추
s('ui_tap','ui','메뉴와 단추: 상아 조각',[rec(D,'414763',0,.05,.154,-300,0,env=decay(.05,.001),filt=lp(5200)),modal(0,.05,1150,22,modes=4,hardness=.5,gain=-10)],3,-7,**U)
s('ui_next','ui','다음: 황동 걸쇠, 살짝 위로',[rec(D,'242866',0,.07,.131,-200,0,env=decay(.07,.001),filt=lp(6500)),bell(.004,1175,.16,-13),bell(.052,1568,.2,-12),rec(D,'386218',.05,.09,.004,300,-9,env=decay(.09,.001),filt=lp(7000))],2,-5,cents=0,**U)
s('ui_pass','ui','넘기기: 나무 알을 내려놓음',[rec(V,W,0,.13,0,-420,0,env=decay(.13,.001)),thump(0,240,150,.12,-9),modal(0,.1,620,30,modes=4,gain=-12)],2,-5,**U)
s('commit','ui','공격과 수비 확정: 가죽과 쇠',[rec(V,'369988',0,.2,2.709,200,0,env=decay(.2,.001)),rec(V,W,0,.12,0,-200,0,env=decay(.12,.001)),rec(D,'386218',.045,.17,.004,-250,-2,env=decay(.17,.001),filt=lp(4200))],2,-4,**U)
s('my_turn','ui','내 차례: 황동과 나무 두 음, 위로',[mar(0,67,0,.35),bell(0,784,.4,-15),mar(.13,74,1,.5),bell(.13,1174.7,.6,-13)],1,-5)
s('denied','ui','못 누르는 것: 막힌 나무 두 번',[rec(V,W,0,.07,0,-500,0,env=decay(.07,.001),filt=lp(2200)),rec(V,W,.085,.08,0,-600,-2,env=decay(.08,.001),filt=lp(2000))],2,-6,**U)
# ---- 카드
s('card_touch','foley','카드를 고름: 종이 끝',[rec(V,T('202544',.785,.997,3.226,8.85,9.93),0,.045,0,200,0,env=decay(.045,.002),filt=hp(700))],4,-10,**U)
s('card_draw','foley','카드가 옴: 슥, 착',[sl(0,.15,900,3600,-9,.8),rec(V,SNAP,.115,.09,0,-100,0,env=decay(.09,.001)),rec(V,W,.118,.06,0,-200,-12,env=decay(.06,.001))],5,-6,peak_at=.12)
s('card_out','foley','카드가 나감: 밀려 내려감',[rec(D,[*T('75536',.02),*T('75543',.05)],0,.2,0,-650,0,env=[[0,.7],[.05,1],[.2,0]]),rec(V,SNAP,0,.06,0,-300,-3,env=decay(.06,.001)),sl(.02,.2,650,2600,-3,.3)],4,-7)
s('hand_gather','foley','손패를 모음',[rec(V,T('202544',.6,3.15),0,.42,0,-100,0,env=[[0,.5],[.3,1],[.42,0]]),rec(V,W,.33,.07,0,-300,-8,env=decay(.07,.001))],2,-7)
s('reveal','foley','상대 주문이 드러남: 큰 종이 휙',[rec(V,'427823',0,.3,.1,-150,0,env=[[0,.2],[.08,1],[.3,0]]),sl(0,.24,420,2700,0,.6),rec(D,['75543','75536'],.02,.24,.03,-500,-6,env=A(.1,.24)),rec(V,SNAP,.01,.07,0,-500,-7,env=decay(.07,.001))],3,-4)
s('settle','foley','드러난 카드가 자리에 섬',[rec(V,SNAP,0,.1,0,-450,0,env=decay(.1,.001)),rec(V,W,.002,.1,0,-500,-4,env=decay(.1,.001)),thump(0,210,130,.12,-8)],3,-5)
s('stack_lay','foley','대응 주문이 쌓임',[sl(0,.09,900,2600,-9,.7),rec(V,SNAP,.06,.1,0,-250,0,env=decay(.1,.001)),rec(V,SNAP[::-1],.085,.08,0,-400,-6,env=decay(.08,.001))],3,-6)
# ---- 판 위
def place(i,db,c,l,low,n):
    L=[rec(V,W,0,min(.2,l),0,c,0,env=decay(min(.2,l),.001)),rec(V,SNAP,0,.09,0,c//2,-4,env=decay(.09,.001)),thump(0,low*2.1,low,l,-4),modal(0,min(.22,l),520,32,modes=5,gain=-13)]
    if l>.25: L.append(rec(V,'389999',0,l,.87,c//2,-5,env=decay(l,.002)))
    if l>.4: L+= [rec(V,'369988',.005,l,2.709,-700,-2,env=decay(l,.002)),rumble(.01,420,l,-9)]
    s(i,'impact',n,L,3,db)
place('place_s',-5,-100,.18,120,'유닛이 놓임: 비용 1~3'); place('place_m',-3,-350,.28,100,'유닛이 놓임: 비용 4~6'); place('place_l',0,-600,.46,82,'유닛이 놓임: 비용 7 이상')
s('equip','impact','공격권을 얻음: 쇠고리',[rec(D,'386218',0,.2,.003,-100,0,env=decay(.2,.001)),rec(D,'395264',.06,.18,.015,-300,-7,env=decay(.18,.001),filt=lp(7000)),rec(V,W,.06,.08,0,-300,-7,env=decay(.08,.001))],3,-4)
s('aim','foley','공격선을 놓음: 활줄',[rec(V,[*T('394178',.07),*T('394185',.092)],0,.09,0,-200,0,env=decay(.09,.002),filt=lp(5200))],3,-9)
s('dash','foley','돌진과 날아감: 천 바람, 끝이 정점',[rec(D,[*T('75536',.02),*T('75543',.05)],0,.17,0,-250,0,env=A(.1,.17)),sl(0,.16,500,2300,-4,.75)],4,-8)
def hit(i,db,c,l,low,note):
    L=[rec(V,'177045',0,min(.14,l),.061,c,0,env=decay(min(.14,l),.001)),rec(V,W+T('369710',.011),0,min(.16,l),0,c-150,-2,env=decay(min(.16,l),.001)),thump(0,low*2.4,low,l,-3),crack(0,-13,2600)]
    if l>.15: L.append(rec(V,'389999',0,l,.87,c,-3,env=decay(l,.001)))
    if l>.3: L+=[rec(D,'94185',0,l,.0,-200,-8,env=decay(l,.004),filt=lp(2600)),modal(0,.25,430,30,modes=6,gain=-9),rec(D,'74184',0,.3,0,-200,-5,env=decay(.3,.001))]
    s(i,'impact',note,L,4,db,cents=35)
hit('hit_s',-4,200,.11,130,'피해 1~2'); hit('hit_m',0,-150,.2,105,'피해 3~5'); hit('hit_l',3,-450,.36,84,'피해 6 이상')
s('crit','impact','치명: 칼날 한 번',[rec(D,[*T('336983',.06),*T('60004',.06)],0,.17,0,-100,0,env=decay(.17,.001),filt=lp(8000)),rec(V,'118799',0,.16,.013,200,-6,env=decay(.16,.001),filt=lp(7500))],2,-1)
s('guard','impact','막음: 쇠테 두른 나무 방패',[rec(D,T('326802',0,.103,.295),0,.2,0,-600,0,env=decay(.2,.001),filt=lp(4600)),rec(V,W,0,.14,0,-600,-1,env=decay(.14,.001)),thump(0,260,140,.16,-6)],3,-3)
s('buff_up','magic','수치가 오름: 두 음 위로',[mar(0,74,0,.2),mar(.075,79,0,.32)],3,-7,cents=0)
s('buff_down','magic','수치가 내림: 풀려 내려감',[rec(V,'394178',0,.12,.07,-700,-3,env=decay(.12,.002),filt=lp(3600)),tone(0,.26,[[0,470,'exp'],[.24,235]],'triangle',env=A(.02,.26),gain=-6,filt=lp(1700)),mar(.02,58,-4,.22)],2,-6)
s('heal','magic','회복: 물방울과 말렛',[rec(V,'364700',0,.2,.046,350,-4,env=decay(.2,.002),filt=lp(6000)),mar(.03,79,-1,.3),mar(.12,83,-3,.35)],2,-6,cents=0)
s('ward','magic','보호막: 유리그릇',[rec(D,['255652'],0,.5,.0,0,0,env=decay(.5,.002),filt=lp(4200)),modal(0,.12,900,60,modes=3,gain=-12)],2,-6,cents=15)
s('mind','magic','정신: 유리알',[rec(D,[*T('346696',.139),*T('404477',.133)],0,.1,0,-400,0,env=decay(.1,.001),filt=lp(6500))],3,-10)
s('trigger','magic','능력 발동: 황동 작은 톡',[bell(0,988,.16,0),rec(D,'242866',0,.05,.131,-100,-6,env=decay(.05,.001),filt=lp(6000))],3,-10)
# ---- 회피와 마지막 타격, 쓰러짐
s('dodge','impact','회피: 유리 막이 한 번 막고 깨짐',[rec(D,'380273',0,.32,.249,-250,0,env=decay(.32,.001),filt=lp(8000)),rec(V,'206153',0,.12,.138,300,-1,env=decay(.12,.001)),rec(D,'104815',.012,.2,.44,-500,-9,env=decay(.2,.001),filt=lp(6500)),thump(0,300,150,.18,-5)],4,0)
s('finish','impact','마지막 영웅이 쓰러져 승부가 난 순간',[rec(D,'276938',0,1.35,1.871,-300,0,env=decay(1.35,.001),filt=lp(8500)),rec(D,'233605',.02,.5,.447,-500,-4,env=decay(.5,.001),filt=lp(8000)),rec(D,'378848',.09,.6,.04,-200,-8,env=decay(.6,.002),filt=lp(7500)),rec(D,'94185',0,1.1,0,-300,-5,env=decay(1.1,.003)),thump(0,220,64,.6,-2),bell(0,392,1.4,-12)],1,3,crackle=True)
s('unit_die','impact','유닛 제거: 얇은 판이 부스러짐',[rec(V,'177045',0,.36,.061,250,0,env=decay(.36,.001)),rec(V,'343098',.02,.25,.234,-200,-5,env=decay(.25,.002)),rec(V,T('423767',1.05,.66,.86),.06,.28,0,-150,-6,env=decay(.28,.002))],4,-5,crackle=True)
s('fade_out','foley','주문이 조각나 흩어짐',[rec(V,T('250842',1.3,1.42,1.68),0,.32,0,500,-1,env=[[0,.8],[.1,1],[.32,0]],filt=hp(900)),rec(V,T('423767',1.05,.6),.0,.2,0,300,-4,env=decay(.2,.002))],3,-8,crackle=True)
s('hero_fall','impact','영웅이 쓰러짐: 무거운 쇠가 내려앉음',[rec(D,'386111',0,.9,.0,-1500,-3,env=decay(.9,.001),filt=lp(3600)),rec(V,'369988',0,.35,2.709,-900,0,env=decay(.35,.001)),rec(V,'369988',.21,.4,.151,-1000,-4,env=decay(.4,.001)),thump(0,190,62,.7,-2),rec(V,'121800',0,.95,.3,-200,-8,env=decay(.95,.01)),rumble(.02,500,.8,-8)],1,1)
s('burn','magic','카드가 불탐',[rec(D,'244926',0,.95,.28,0,0,env=[[0,.2],[.12,1],[.5,.7],[.95,0]]),rec(V,'381862',0,.6,.75,-200,-6,env=[[0,.1],[.1,1],[.6,0]]),rec(V,'343098',.05,.25,.234,-400,-5,env=decay(.25,.002)),rec(V,'250842',.08,.8,1.2,300,-15,env=[[0,0],[.15,1],[.5,.6],[.8,0]],filt=hp(1500))],2,-4,crackle=True)
s('recall','foley','패로 되돌림: 바람에 들림',[rec(D,'182923',0,.42,1.4,500,0,env=[[0,.0],[.2,1],[.42,0]]),sl(0,.36,500,3200,-3,.8),rec(V,SNAP,.3,.07,0,0,-7,env=decay(.07,.001))],3,-6)
# ---- 진화, 라운드, 결과
def evo(i,note,L): s(i,'magic',note,[rec(D,'182923',0,1.05,1.2,0,-7,env=[[0,0,'cos'],[.98,1],[1.05,0]]),tone(0,1.02,[[0,110,'exp'],[1,220]],'triangle',env=[[0,0,'cos'],[.98,1],[1.02,0]],gain=-13),rec(D,'74184',1.0,.7,0,-250,-1,env=decay(.7,.001)),thump(1.0,200,72,.6,-3),*L],1,2,peak_at=1.0)
evo('evolve_east','동쪽 진화: 징과 나무 종',[rec(V,'121800',1.0,2.0,.3,300,-3,env=decay(2.0,.004)),mar(1.0,67,-3,.8),mar(1.14,74,-4,.8),mar(1.28,79,-5,.9)])
evo('evolve_west','서쪽 진화: 나팔 한 화음과 북',[rec(V,'369912',1.0,1.3,.08,-1200,-5,env=[[0,1],[.7,.8],[1.3,0]],filt=lp(5200)),rec(V,'369912',1.0,1.3,.08,-500,-7,env=[[0,1],[.7,.8],[1.3,0]],filt=lp(5200)),bell(1.0,659.3,1.6,-12)])
evo('evolve_sand','모래 진화: 현을 훑고 유리 종',[rec(V,'149187',1.0,2.0,1.238,0,-1,env=decay(2.0,.004)),bell(1.0,880,1.6,-13),bell(1.12,1108.7,1.5,-15)])
s('round','impact','준비 라운드: 북 한 번과 황동 테',[rec(D,'74184',0,.6,0,0,0,env=decay(.6,.001)),thump(0,190,92,.5,-4),bell(0,523,.9,-14),modal(0,.2,420,30,modes=5,gain=-10)],2,-3,cents=0)
s('round_war','impact','공격 라운드: 북 두 번',[rec(D,'74184',0,.4,0,-100,-3,env=decay(.4,.001)),modal(0,.2,390,30,modes=5,gain=-12),rec(D,'74184',.24,.8,0,-250,0,env=decay(.8,.001)),thump(.24,190,80,.6,-3),modal(.24,.2,360,30,modes=5,gain=-9),bell(.24,440,1.1,-12)],1,-2,peak_at=.24)
s('win','magic','이김',[rec(V,'149187',0,2.3,1.238,0,-2,env=decay(2.3,.004)),*[mar(t,n,-1,.9) for t,n in((0,69),(.14,73),(.28,76),(.46,81))],bell(.46,1760/2,1.8,-10),rec(D,'74184',.46,.7,0,0,-4,env=decay(.7,.001))],1,1)
s('lose','magic','짐',[*[mar(t,n,0,.9) for t,n in((0,64),(.26,60),(.56,57))],rec(V,'121800',.56,1.4,.3,-300,-8,env=decay(1.4,.02)),tone(.56,1.2,220,'triangle',env=A(.05,1.2),gain=-14)],1,-2)
# ---- 주문 열두 묶음
P=lambda i,note,L,n=2,db=-2,**k:s('sp_'+i,'magic',note,L,n,db,**k)
P('bolt','벼락: 마른 나무가 쪼개지고 짧은 천둥',[rec(V,'177045',0,.3,.061,300,0,env=decay(.3,.001)),crack(0,-5,3000,.02),rec(V,'188767',.0,.9,.0,200,-3,env=[[0,.8],[.1,1],[.9,0]]),rec(D,'432163',.05,.8,.41,300,-6,env=decay(.8,.01))],crackle=True)
P('fire','불: 확 붙음',[rec(V,'381855',0,.7,.42,200,0,env=[[0,.3],[.08,1],[.7,0]]),rec(D,'249809',0,.4,2.0,0,-3,env=[[0,.3],[.06,1],[.4,0]]),rec(D,'386379',0,.12,.01,0,-4,env=decay(.12,.001)),rec(V,'250842',.03,.5,1.28,900,-6,env=[[0,.2],[.06,1],[.5,0]],filt=hp(1500))],crackle=True)
P('blade','날과 별: 얇은 쇠와 유리',[rec(V,'118799',0,.4,.013,150,0,env=decay(.4,.001),filt=lp(8000)),rec(D,'255668',.05,.35,0,-300,-10,env=decay(.35,.001)),rec(D,'346696',.12,.12,.139,200,-9,env=decay(.12,.001)),rec(D,'164220',.0,.12,.235,0,-7,env=decay(.12,.001),filt=lp(7500))])
P('cannon','포격: 대포와 쇳조각',[rec(D,'94185',0,.9,0,100,0,env=decay(.9,.003)),rec(V,'210613',0,.6,.71,200,-2,env=decay(.6,.003)),thump(0,200,70,.4,-4),rec(D,'326802',.07,.18,.103,-200,-12,env=decay(.18,.001),filt=lp(6000))],crackle=True)
P('shield','방패와 벽: 돌과 쇠가 맞물림',[rec(D,T('326802',.103,.295),0,.24,0,-900,-1,env=decay(.24,.001),filt=lp(4000)),rec(V,'369988',0,.35,2.709,-500,0,env=decay(.35,.001)),rec(V,W,.09,.14,0,-700,-3,env=decay(.14,.001)),thump(0,210,110,.25,-5)])
P('rally','기세: 뿔나팔 한 음과 깃발',[rec(V,'369912',0,.65,.08,-1700,0,env=[[0,.6],[.06,1],[.4,.8],[.65,0]],filt=lp(3800)),rec(D,'74122',0,.3,0,-100,-5,env=decay(.3,.001)),rec(D,'330963',.02,.45,.92,-300,-9,env=A(.1,.45))])
P('muster','모임과 출발: 북과 발걸음, 돛천',[rec(D,'74122',0,.16,0,0,-2,env=decay(.16,.001)),rec(D,'74118',.15,.2,0,0,0,env=decay(.2,.001)),rec(D,'74122',.3,.3,0,-100,-1,env=decay(.3,.001)),rec(D,'330963',.05,.55,.92,-500,-6,env=A(.2,.55))])
P('book','책과 지도: 책장 넘김',[rec(V,T('423767',1.03,.6),0,.32,0,-100,0,env=[[0,.6],[.05,1],[.32,0]]),rec(D,'335511',.1,.3,.2,0,-8,env=A(.1,.3)),bell(.14,1174.7,.5,-16)],3)
P('craft','공방: 태엽 감김과 망치',[rec(D,T('386202',1.458,1.599),0,.2,0,-150,-3,env=[[0,1],[.17,1],[.2,0]],filt=lp(7000)),rec(D,'386111',.2,.45,0,-900,-3,env=decay(.45,.001),filt=lp(5200)),rec(V,W,.2,.1,0,-400,-2,env=decay(.1,.001))])
P('wind','바람: 돌풍과 천',[rec(D,'182923',0,.75,1.3,200,0,env=A(.3,.75)),sl(0,.6,350,2100,-4,.5),rec(D,'330963',.1,.4,1.08,0,-8,env=A(.1,.4))])
P('bloom','꽃: 잎이 흩날리고 나무 방울',[rec(V,T('250842',1.3,1.59),0,.55,0,200,-2,env=[[0,.5],[.12,1],[.55,0]]),mar(0,76,-3,.3),mar(.09,79,-4,.3),mar(.18,83,-5,.4)],cents=0,crackle=True)
P('bell','종과 소원: 종 한 번과 놋그릇',[rec(D,'353233',0,1.0,.133,-500,-2,env=decay(1.0,.001),filt=lp(5200)),rec(D,'255652',.02,.7,0,-200,-5,env=decay(.7,.002),filt=lp(3800))])
s('heavy','impact','값비싼 주문의 무게',[thump(0,170,66,.5,0),rec(D,'74184',0,.4,0,-500,2,env=decay(.4,.001)),modal(0,.3,330,30,modes=6,gain=-8)],1,-5)
import re,json
used=sorted(set(re.findall(r'"(\d{4,6})"',json.dumps(X))))
print(len(X),'소리',sum(x['variants'] for x in X),'파일, 녹음',len(used))
save('project.json','Even after',X,variants=3,style={'space':{'size':.35,'decay':.38,'mix':.07}})
