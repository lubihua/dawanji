# 大湾鸡嘉年华

## 👉 [点这里直接玩](https://lubihua.github.io/dawanji/)

![大湾鸡嘉年华](art/banner.webp)

大湾鸡角色的网页小游戏，手机和电脑都能玩。主页可以切换正常版和像素版画风。

- **连连看**：两只相同的鸡，连线不超过两个弯才能消除
- **消消乐**：三只排成一线就消除，30 关闯关
- **大冒险**：横版跑跳顶砖，大湾区 10 关（[直接进入](https://lubihua.github.io/dawanji/run/)）
- **贪吃鸡**：贪食蛇玩法，带队吃蛋挞，集齐 22 只大湾鸡（[直接进入](https://lubihua.github.io/dawanji/snake/)）
- **老鹰抓小鸡**：拖动鸡妈妈护住小鸡，5 座城市 5 关（[直接进入](https://lubihua.github.io/dawanji/chase/)）
- **城市跑酷**：三车道换道、跳、蹲，跑遍大湾区 11 座城市（[直接进入](https://lubihua.github.io/dawanji/parkour/)）
- **跳舞机**：跟着节拍踩四个方向的箭头，也能导入自己的歌（[直接进入](https://lubihua.github.io/dawanji/dance/)）
- **飞行棋**：1–4 人飞行棋，可以和电脑下，带中文配音（[直接进入](https://lubihua.github.io/dawanji/ludo/)）
- **美食街**：挑一只大湾鸡当厨师，大湾区 11 城各开一家店，做招牌点心、赚钱升级，每家 15 关（后 5 关是挑战关）（[直接进入](https://lubihua.github.io/dawanji/food/)）
- **期待无双塔防**：大湾鸡战姜丝，放炮塔、放技能守住茶楼，10 关（[直接进入](https://lubihua.github.io/dawanji/td/)）
- **大湾鸡卡丁车**：3D 赛车，六条大湾区赛道，漂移、氮气加速、抽道具；大湾区锦标赛十二关，赢星星解锁车身（[直接进入](https://lubihua.github.io/dawanji/kart/)）
- **击掌王**：和蒸笼里探头的大湾鸡击掌，躲开鞭炮和王子，12 关闯关，支持键盘和手柄（[直接进入](https://lubihua.github.io/dawanji/whack/)）
- **弹弹小鸡**：拉弹弓把大湾鸡弹出去砸倒姜丝的房子，5 种鸡、4 种道具，33 关闯关（[直接进入](https://lubihua.github.io/dawanji/sling/)）

## 本地运行

    npm start      # 打开 http://localhost:8000
    npm test

纯静态页面，无需构建。大冒险在 `run/` 目录，贪吃鸡在 `snake/` 目录，老鹰抓小鸡在 `chase/` 目录，城市跑酷在 `parkour/` 目录，跳舞机在 `dance/` 目录，飞行棋在 `ludo/` 目录，美食街在 `food/` 目录，塔防在 `td/` 目录，击掌王在 `whack/` 目录，弹弹小鸡在 `sling/` 目录（物理引擎 planck.js，MIT 许可，见 `sling/vendor/LICENSE.txt`），卡丁车在 `kart/` 目录（3D 部分使用 three.js，MIT 许可，见 `kart/three-LICENSE.txt`）。

## 素材来源

角色图与标题图由豆包 AI 生成。大冒险的地形、敌人和远景来自 [Kenney New Platformer Pack](https://kenney.nl/assets/new-platformer-pack)（CC0），部分道具图标来自 [Fluent Emoji](https://github.com/microsoft/fluentui-emoji)（MIT），许可证在 `run/img/`、`snake/img/`、`chase/img/` 和 `parkour/img/`。跳舞机的 Shenyang、Disco con Tutti、Monkeys Spinning Monkeys 由 Kevin MacLeod（[incompetech.com](https://incompetech.com)）创作，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，见 `dance/music/LICENSE.txt`；《茉莉花》是传统民歌，现场合成。飞行棋和美食街的配音由开源语音模型 [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M-v1.1-zh)（Apache 2.0）合成。
