# Pacific Flight Lab：浏览器里的太平洋战争空战游戏

[![在线试玩](https://img.shields.io/badge/在线-试玩-ffd27a?style=for-the-badge)](https://pacific-flight-lab.pages.dev) [![License: MIT](https://img.shields.io/badge/license-MIT-34525f?style=for-the-badge)](LICENSE)

一个免费、开源的二战飞行游戏，打开浏览器就能在线玩，不用安装。驾驶太平洋战争里的俯冲轰炸机、鱼雷机、战斗机和重型轰炸机，攻击航母、战列舰、巡洋舰和驱逐舰，可以一个人玩，也可以和朋友联机。鼠标指向哪里，飞机就自己飞向哪里；俯冲、鱼雷攻击、着舰这些要你自己来。

**在线试玩：https://pacific-flight-lab.pages.dev** （用带鼠标的电脑浏览器打开，不用安装）

[English](README.md)

![一架深蓝色的飞机从着火的航母上方拉起](docs/over-a-burning-carrier.jpg)

| | |
|---|---|
| ![攻击战列舰](docs/attack-on-battleship.jpg) | ![命中后拉起脱离](docs/pulling-away.jpg) |
| ![停满飞机的飞行甲板遭到攻击](docs/flight-deck-under-attack.jpg) | ![炸弹在航母上爆炸](docs/carrier-hit.jpg) |

所有图片都是在游戏里用拍照模式拍的。

## 有什么

- **27 种飞机**，各有自己的飞行模型、挂载和毁伤：零战 21 / 22 / 52 型、九九舰爆、九七舰攻、彗星、一式陆攻、樱花、F4F 野猫、F6F 地狱猫、F8F 熊猫、F4U 海盗、SBD 无畏、TBF / TBM 复仇者、B-25、B-17、兰开斯特、B-29，还有两架后来的喷气机 F-14A 和 MiG-21bis。
- **鼠标瞄准**：由“教官”替你打杆，类似 War Thunder 的街机模式。油门、襟翼、起落架、减速板由你控制。
- **打哪伤哪的军舰**：航母、战列舰、巡洋舰、驱逐舰都有舱室、火灾、进水，每次命中都有剖面图。军舰会规避鱼雷，也会还击。
- **各有打法的武器**：俯冲轰炸、用投弹瞄准镜的水平轰炸、必须低空低速投放的鱼雷、跳弹轰炸、火箭弹、Tallboy 和 Grand Slam，喷气机有红外格斗弹和热焰弹。
- **任务**：攻击航母、舰队防空、攻击岛屿、着舰练习、自由飞行；三张地图：环礁、海峡，还有可以钻进去追逐的峡谷。
- **传奇征途**：跟着贝斯特、村田重治、江草隆繁三位飞行员，按他们真实飞过的日子一章一章打，每章单独存档。
- **飞行教学**：第一次打开时可选，两分钟，一次教一个操作，没有人向你开火。
- **双人联网**：协同攻击（两人同一方，一起打敌方航母，对方炸出来的伤害你也看得到）、空战对决，或航母对战。房主发一个链接，两边的浏览器直接相连（WebRTC），连不上时走中继。
- 后座机枪手视角、**拍照模式**（P）、海图（M）、中英文界面。

这是一个讲飞机和军舰、以及它们当年怎么用的游戏，是对历史的推演。地图上的地方是虚构的。

## 按键

| 按键 | 作用 |
|---|---|
| 鼠标 | 操纵方向 |
| 左键 | 机枪机炮 |
| 空格 | 炸弹、鱼雷、火箭弹或导弹 |
| Shift / Ctrl、滚轮 | 油门 |
| W S、A D、Q E | 手动俯仰、滚转、方向舵 |
| F、G、H、B | 襟翼、起落架、减速板、机轮刹车 |
| V | 视角：追尾、座舱、机枪手 |
| T | 投弹瞄准镜 |
| R | 热焰弹（喷气机） |
| C（按住）、X（按住） | 环顾、看炸弹 |
| Z、右键 | 放大 |
| P | 拍照模式 |
| M | 海图 |
| Enter | 坠毁后在附近重新升空 |
| Esc | 菜单 |

完整的列表在菜单的 Keys 里。

## 在自己电脑上运行

需要较新的 Node.js（开发时用的是 25）和 Python 3。

```bash
git clone https://github.com/romeo1397/pacific-flight-lab.git
cd pacific-flight-lab/flight-lab
npm install
python3 tools/serve.py
```

然后打开 http://localhost:8950 。没有构建步骤，浏览器直接加载 `flight-lab/src` 里的文件。

同一个网络里两个人玩：`python3 tools/serve.py --lan`，另一位打开它打印出来的地址。

测试：在 `flight-lab` 里运行 `npm test`。

## 许可证

| 内容 | 许可证 | 要求 |
|---|---|---|
| 代码 | [MIT](LICENSE) | 保留版权声明和许可证文本 |
| 美术资产：模型、贴图、地图、图片，以及 `art/` 里生成它们的脚本 | [CC BY 4.0](LICENSE-ASSETS.md) | 在别人看得到的地方署名 Pacific Flight Lab 并附链接 |
| 六个飞机模型（两型零战、F4F、SBD、D3A、TBF），照 Kaboldy 在 Wikimedia Commons 上的三视图做的 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) | 署名，改过的版本用同样的许可证共享 |

**关于名字。** "Pacific Flight Lab" 是这个游戏和它的网站的名字，这里的任何许可证都不授予使用这个名字的权利。改过的版本，或者放到别的网站上的副本，要另起名字，也不能说成是原版。欢迎注明"基于 Pacific Flight Lab"。

如果你在它的基础上做了东西，即使许可证没有要求，也希望你能附一个链接。细节见 [`NOTICE.md`](NOTICE.md) 和 [`flight-lab/CREDITS.md`](flight-lab/CREDITS.md)。

代码、模型和贴图是一个人指挥 AI 编程助手（Claude）写出来的。飞机数据来自公开资料，估计值在代码里标了 `EST`。

本项目与 Gaijin Entertainment、War Thunder 以及其他任何游戏或发行商没有关系。
