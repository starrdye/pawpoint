<p align="right"><strong>🌐 Language / 语言：</strong> <a href="README.md">English</a> | <strong>简体中文</strong></p>

<div align="center">
  <img src="./assets/banner.png" alt="Pawpoint — 让你家的猫追着 Mac 鼠标跑" width="100%"/>

  <br/><br/>

  <p>
    <img src="https://img.shields.io/badge/macOS-14%2B-2e2138?style=flat-square&logo=apple&logoColor=white" alt="macOS 14+"/>
    <img src="https://img.shields.io/badge/Swift-5%20%2B%20Vision-f2a0ae?style=flat-square&logo=swift&logoColor=2e2138" alt="Swift 5 + Vision"/>
    <img src="https://img.shields.io/badge/WebGL%202-零外部依赖-ffd6de?style=flat-square" alt="WebGL 2 零外部依赖"/>
    <img src="https://img.shields.io/badge/隐私-100%25%20本地处理-a7e3c5?style=flat-square" alt="100% 本地处理"/>
    <img src="https://img.shields.io/badge/EN%20%7C%20中文-双语支持-e6d9ff?style=flat-square" alt="双语支持"/>
    <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-a7e3c5?style=flat-square" alt="MIT License"/></a>
  </p>

  <p>
    上传 1–3 张照片，生成一只花色、体型、脾气都像你家猫的 3D 小跟班，安静住在 Mac 菜单栏里。<br/>
    零外部依赖，免权限，不联网，只有一只很有脾气的小猫。
  </p>

  <p>
    <a href="#在线演示">演示</a> ·
    <a href="#动态预览">动态预览</a> ·
    <a href="#它能做什么">功能亮点</a> ·
    <a href="#七种性格">七种性格</a> ·
    <a href="#快速开始">快速开始</a> ·
    <a href="#项目结构">项目结构</a>
  </p>

  <br/>

  <p>
    <a href="https://tooboss.com/pawpoint/app/">
      <img src="https://img.shields.io/badge/交互演示-浏览器即玩-ff6f86?style=for-the-badge&logo=safari&logoColor=white" alt="浏览器交互演示"/>
    </a>
    &nbsp;
    <a href="https://github.com/starrdye/pawpoint/releases/latest">
      <img src="https://img.shields.io/badge/下载_v0.1-MACOS_14%2B-2e2138?style=for-the-badge&logo=apple&logoColor=white" alt="下载 Pawpoint v0.1 macOS 版"/>
    </a>
  </p>
</div>

---

## 🎀 这是什么？

大多数桌面宠物给每个人的都是同一只像素猫。**Pawpoint** 做的是**你家的那一只**：

- 📸 **照片 → 3D 小猫**：调用 macOS 本地 Vision 框架识别猫咪轮廓、关节与体型，把真实花色映射到多层毛发 WebGL 2 模型上。也可以直接从 **8 只现成猫咪**开始。
- 🪶 **极简轻量**：原生 Swift 菜单栏应用，**零第三方库、零额外下载**，压缩包仅约 `1.2 MB`，支持 Apple Silicon 与 Intel 双架构。
- 🔒 **免权限、完全离线**：不需要辅助功能权限，不上传照片，不保存原图，无需注册账号。

---

## 🐱 动态预览

<div align="center">
  <table>
    <tr>
      <td align="center" width="33%">
        <img src="./assets/demo-chase.gif" alt="爱玩银虎斑追逐并拍打鼠标" width="100%"/>
        <br/><b>追逐与拍打</b><br/><sub>悄悄靠近、抬爪拍鼠标、抓住了抱住不放</sub>
      </td>
      <td align="center" width="33%">
        <img src="./assets/demo-pet.gif" alt="英短蓝猫翻身打呼噜并冒爱心" width="100%"/>
        <br/><b>摸头打呼噜</b><br/><sub>闭眼往手心顶，翻身露肚皮冒爱心</sub>
      </td>
      <td align="center" width="33%">
        <img src="./assets/demo-type.gif" alt="奶牛猫在小键盘上跟着打字" width="100%"/>
        <br/><b>陪你打字</b><br/><sub>你敲键盘，它也在小键盘上跟着敲</sub>
      </td>
    </tr>
  </table>
  <sub><i>以上动图均由 Pawpoint 自身的 WebGL 2 毛发与骨骼引擎直接渲染。</i></sub>
</div>

<details>
<summary><b>展开查看不同性格的追扑与打字动作分镜</b></summary>
<br/>
<div align="center">
  <img src="./assets/actions.png" alt="随和、爱玩、小猎手、胆小四种性格与打字动作分镜" width="100%"/>
</div>
</details>

### 真实照片 → 3D 模型

<div align="center">
  <img src="./assets/photo-to-3d.png" alt="CC0 真实胖橘白猫照片生成的 Pawpoint 3D 模型（正面、侧面、背面）" width="100%"/>
  <p><sub>单张 <b>CC0</b> 开源照片（Wikimedia Commons <code>File:Fat Cat.JPG</code>，Tdwittt）实测直出：Vision 自动识别出 <b>胖瘦 1.80</b>（满级大胖）、橘白花色和圆润屁股轮廓。</sub></p>
</div>

---

## 🌐 在线演示

Pawpoint 自带一个**可独立打开的网页交互演示**（[`site/index.html`](./site/index.html)），运行的是和 Mac 应用完全相同的 WebGL 2 小猫引擎——可以选猫、摸猫、滚动、打字，并体验全部 7 种性格：

**👉 [立即在线体验：tooboss.com/pawpoint/app/](https://tooboss.com/pawpoint/app/)**

```bash
# 也可以一条命令在本地打包打开
./site.sh && open dist/site/index.html
```

> 在 Mac 应用内，这一页同时也是首次启动的**使用指南**。

---

## ✨ 它能做什么

### 🖱️ 追赶与互动
- 默认与鼠标保持舒适距离（菜单栏可选 **近 / 适中 / 远**），鼠标小幅移动时只会转头看你。
- 附近轻轻晃动鼠标会勾起它玩的兴致：压低身子靠近、抬爪、挥拍、抓住了还抱着不放，然后退开。
- 追赶速度可选 **悠闲 / 自然 / 敏捷**。点击、滚动或抖动鼠标不会打断它奔跑。

### 🤍 摸摸它（鼠标就是你的手）
鼠标移到它身边即可互动，且**点击会直接穿过小猫落到下层窗口**：
- **摸头**：眯起眼睛、往手心里顶、打呼噜、冒爱心。
- **挠下巴**：仰起头，呼噜声最大。
- **摸背**：屁股会跟着翘起来。
- **揉肚子**：可能翻身求继续，也可能**抱住你的手兔子蹬**，或者给你一爪子。
- **碰爪子 / 尾巴**：会缩回爪子；逗尾巴太久会先飞机耳甩尾警告，再反击。
- 持续抚摸会每几秒切换动作（蹭手、举爪、踩奶、趴平，或六种露肚皮姿势）。睡觉时摸它也不会把它吵醒。

### ⌨️ 陪你打字
它会搬出自己的小键盘跟着敲。macOS 只提供**按键次数**，**永远看不到你按了哪个键**。

### 🔊 纯代码合成的声音
不包含任何录音文件：会随你的手势起伏的呼噜声，加上喵喵叫、哈气和拍爪声，全部由代码实时合成。菜单栏可选 **关闭 / 只有呼噜声（默认）/ 全部声音**。

### 😴 真正的小睡
没人理的时候它会趴下睡几分钟（懒猫睡得更久）。点它一下立刻醒来；**按住拖动**可以把它挪到别处，它会软绵绵地继续睡。只有睡着时，身体上方的一块极小透明窗口会接住点击，其余区域依旧穿透。

### 🎨 照片制作器与体型滑块
从 1–3 张照片自动推断**胖瘦、腿长、脸宽、耳朵和尾巴**，每一项都可以手动微调，也内置画笔和取色器用来修补没拍到的花色。
- 调过“圆润”以后，脸颊、脖子和腿也会跟着变圆，站距变宽，走路带点摇摆。
- **最佳拍照方式**：1 张清楚的正脸照 + 1 张拍到全身、脚和尾巴的侧面照。躺着或裁切过的照片会依据头部推测，并倾向“适中”。
- 体型和大小会自动影响**活力**（轻盈的猫爱跑爱跳，重一点的容易喘、更爱睡），也可以手动拖活力滑块覆盖。

---

## 🐈 七种性格

按每只猫独立保存，决定它有多爱跟、靠多近、给不给摸、以及闲着干什么：

| 性格 | 表现 |
|---|---|
| **随和 (Easy-going)** | 你走远了就跟过来，然后继续过它的猫生。 |
| **懒洋洋 (Lazy)** | 走到一半就躺下，超能睡，还很难叫醒。 |
| **胆小 (Shy)** | 远远看着你，动作太急会跑掉，温柔一点会慢慢靠近。 |
| **爱玩 (Playful)** | 满屏幕跑酷，拍鼠标，什么都要掺一脚。 |
| **黏人 (Clingy)** | 寸步不离，一摸就呼噜，不理它会抱怨。 |
| **暴脾气 (Grumpy)** | 心情好才慢悠悠跟着，摸它后果自负。 |
| **小猎手 (Hunter)** | 压低身子悄悄潜行，扭屁股，扑上去抱住不放。 |

**内置 8 只现成猫咪**：橘猫 · 银虎斑 · 黑猫 · 白猫 · 奶牛猫 · 三花猫 · 暹罗猫 · 英短蓝猫。

---

## 🚀 快速开始

**直接下载（已签名并通过 Apple 公证）：** 前往 [**GitHub Releases (v0.1)**](https://github.com/starrdye/pawpoint/releases/latest) 下载 **`Pawpoint-app.zip`**，解压后拖进“应用程序”文件夹即可正常打开。

**或从源码构建：** macOS 14（Sonoma）或更新版本，以及 Xcode Command Line Tools。无需下载任何依赖。

```bash
# 构建通用二进制 dist/Pawpoint.app (arm64 + x86_64)
./build.sh
open dist/Pawpoint.app

# 打包可独立打开或部署的交互演示 / 使用指南网页
./site.sh
open dist/site/index.html
```

- **添加自己的猫**：点击顶部菜单栏的小猫图标 → *“用照片做一只猫，或修改…”*（或者在运行时再次打开 Pawpoint）。
- **使用指南**：首次启动会自动打开，之后可在菜单栏点 **使用指南** 重看。
- **双语切换**：自动跟随系统语言（支持 **中文 / English**，其他语言默认英文），可在窗口顶部或菜单栏随时切换。

### 打包发给测试者

```bash
# 生成本地未签名测试包（dist/Pawpoint-app.zip + dist/Pawpoint-demo-page.zip）
./share.sh local

# 签名并通过 Apple 公证（需要 Developer ID 证书及 keychain 配置 "pawpoint"）
xcrun notarytool store-credentials pawpoint
./share.sh
```

未签名时，其他 Mac 首次打开需要在“系统设置 → 隐私与安全性”里点一次“仍要打开”（打包时会自动附上 `site/how-to-open.txt` 说明）。

---

## 🔒 隐私与续航

- **照片本地处理**：使用 Apple Vision 框架在本地识别，原图不上传、不保存，只把做好的猫咪数据存在 `~/Library/Application Support/Pawpoint`。
- **不会记录按键内容**：只读取 `CGEventSource.counterForEventType` 的按键总数，看不到具体按了什么键。
- **无需特殊权限**：不用开辅助功能或输入监控即可响应鼠标、滚轮和点击。
- **省电绘制**：仅在快速运动时以屏幕全速刷新，静止时降为 **8 fps**，隐藏时不绘制，低电量模式下最高 **60 fps**。

---

## 🗺️ 项目结构

| 路径 | 职责 |
|---|---|
| `Sources/Analyse.swift` | 本地 Vision 识别猫咪、骨骼关节与前景遮罩 |
| `Sources/App.swift` | 菜单栏、透明桌面窗口、睡着点击层、存档管理 |
| `Sources/Web.swift` | WebKit 通信桥与高刷开关 |
| `Sources/Words.swift` | 菜单栏文案（英文为 key） |
| `web/model.js` | 程序化 3D 猫咪骨骼与体型 |
| `web/render.js` | WebGL 2 多层毛发着色器、眼睛、胡须与阴影 |
| `web/motion.js` | 骨骼动画引擎与桌面姿势 |
| `web/sound.js` | 纯代码 WebAudio 呼噜、喵叫、哈气与拍爪声 |
| `web/persona.js` | 七种性格及体型活力修正 |
| `web/coat.js` · `web/build.js` | 照片花色贴图迁移与体型比例推断 |
| `web/brain.js` | 自主行为、玩耍、睡觉与抚摸状态机 |
| `web/presets.js` | 八只现成预设猫咪 |
| `web/studio.*` · `web/lang.js` | 照片制作界面、画笔修补工具与双语文案表 |
| `site/` · `site.sh` | 网页交互演示与使用指南（输出至 `dist/site`） |
| `icon/draw.js` · `icon/make.sh` | 用英短蓝猫生成 `icon/Pawpoint.icns`（跳过小于 64 px 尺寸，避免系统灰框） |

<details>
<summary><b>已知限制与技术说明</b></summary>

- **适用范围**：目前仅限猫咪、仅支持 macOS 14+（无 Windows 版）。
- **照片推断限制**：未拍到的另一侧会镜像处理；缺少全身照时体型按头部猜测；长毛猫容易被看胖；正脸坐姿或趴着的胖猫常被识别为“适中”，可用“胖瘦”滑块手动微调。
- **120 Hz 说明**：高刷渲染使用了一个 Apple 未公开的 WebKit 开关（`Sources/Web.swift` 中的 `drawAtFullRefreshRate`）。若上架 Mac App Store 需去掉此开关，以 60 Hz 运行。
- **原创声明**：猫咪形象、动作与代码均为本项目编写，不含 Cat Cursor、Purrsor 或 Meow Cursor 的任何素材、动画或代码。

</details>

<div align="center">
  <br/>
  <img src="./icon/icon.png" alt="Pawpoint icon" width="76"/>
  <br/>
  <sub>用 Swift、Vision、WebGL 2 和一点点猫脾气做成 🐾</sub>
</div>
