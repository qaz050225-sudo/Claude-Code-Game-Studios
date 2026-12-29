<!-- PROTOTYPE - NOT FOR PRODUCTION -->
# 전장 굽기

게임에 들어가는 것은 `assets/arena/`의 그림뿐이다. 모양이나 빛을 바꿀 때만 다시 굽는다. 그래픽 장치 없이 CPU로 돌고, 4코어에서 전장 하나에 15분쯤 걸린다.

```
python3 -m venv env && env/bin/pip install bpy==5.2.6 pillow
node export.js geo                                  # world.js의 건물과 풍경을 geo/이름.json으로
env/bin/python bake.py geo out hanok vista 56 1     # 메뉴 풍경 1920x864. 끝의 두 수는 표본 수, 크기 배율
env/bin/python bake.py geo out hanok board 72 1     # 판 2496x1280과 움직임 가림 624x320
env/bin/python pack.py out ../..                    # assets/arena/이름_*.js로 담기
```
이름은 `hanok sakura paris fleet azure apadana`. 시험은 표본 10, 배율 .33이면 1분쯤이다.

| 파일 | 맡은 일 |
|---|---|
| `world.js` | 건물과 풍경의 각진 모양 |
| `props.py` | 판 둘레의 물건 `p_이름`, 왼쪽 날개의 작은 물건 `t_이름` |
| `bake.py` | 판과 홈(`R`은 `js/view.js`의 `V.R`과 같아야 한다), 재질, 빛, 카메라 |
| `pack.py` | 색을 다듬고 webp로 줄여 스크립트에 담기 |
