# ClickReel

[Download the offline editor](https://github.com/MakeMoneyy/ClickReel/releases/latest/download/ClickReel.html) · [Download a sample tour](https://github.com/MakeMoneyy/ClickReel/releases/latest/download/Palette-Demo.html) · [中文快速上手](#先试一遍)

Turn a screen recording or a few screenshots into an interactive product tour that works offline. Export one HTML file for visitors and an illustrated Markdown guide for GitHub. All editing happens in the browser. The editor UI is in Chinese.

**把录屏变成能点的产品演示。** 发布一个开发工具时，读者可以先走一遍核心流程，再决定是否安装。也适合给客户演示需要登录的后台，或给同事写操作手册。

![ClickReel 编辑器](demo/editor.png)

## 先试一遍

[下载单文件编辑器](https://github.com/MakeMoneyy/ClickReel/releases/latest/download/ClickReel.html)，用浏览器打开，点右上角「预览」。在五步配色示例里点紫色圆点前进。也可以[下载示例成品](https://github.com/MakeMoneyy/ClickReel/releases/latest/download/Palette-Demo.html)，看看访客看到的效果。使用源码时直接打开 `index.html` 即可。

1. 拖入 [10 秒配色录屏](demo/palette-input.mp4)。如果同时选择[同名 SRT](demo/palette-input.srt)，工具会按每条字幕中点取图，用字幕作标题。也可以直接拖入多张 PNG、JPEG 或 WebP。
2. 选择步骤，检查截图。在画面上单击，标出观众应该点的位置。视频模式下可以微调取帧或插入步骤。需要遮住邮箱等内容时，选「隐私遮挡」并拖出矩形。
3. 预览后导出。有公开仓库时，可把完整 HTTPS 地址填到导出框，观众会在最后一步看到访问入口。

| 产物 | 如何使用 |
| --- | --- |
| HTML | 一个文件，离线浏览器播放。支持点击、方向键、回放和跳步。 |
| ZIP | 包含交互演示、标注过的截图、README、项目 JSON。两步以上还会生成 OpenLaunch 配置和说明。 |
| JSON | 保存后再导入编辑。截图已经打码，取帧时间和原视频不会带入。 |

## 适用范围与隐私

- 按画面变化自动选取最多 12 帧。它无法识别每一次点击，短暂浮层、滚动或小按钮变化可能漏掉。请手工设置引导点。每个项目上限 32 步，每步一个引导点。支持的编码取决于浏览器。
- 演示由截图组成，只能走预设步骤。截图最长边 1600 像素。项目标题和步骤标题可能来自文件名和字幕，分享前请检查文字、链接及每张截图。
- 需要手工框选敏感信息。全局遮挡按相对坐标应用，滚动或窗口变化后应逐张检查。导出会在本地重新绘制图片，遮挡区域写入像素。编辑期间原图仍在内存中，切勿直接共享编辑会话。
- 无需注册、扩展、后端或模型。刷新会丢失未导出的修改，请先下载 JSON。私有演示不要放入公开仓库。

## 本地开发与分发

Open `index.html` directly. Drop in a browser-decodable video or images, position each hotspot, draw redactions and choose Export. Optional SRT cues select frames by midpoint. Scene detection suggests up to 12 steps. Review all text and images before sharing. Save JSON before closing the editor.

无需安装依赖。要生成单文件编辑器，在本目录运行 `node build.mjs`。部署静态站点时只需要 HTML、CSS、JS、SVG、fonts 和第三方许可文件。这里的 `demo.js` 包含内置样图。

## 从演示自动生成推广素材

这是一个可选集成，需要另行准备 OpenLaunch。仓库只包含接入脚本。编辑器和演示导出都可以独立运行。

把 ClickReel 和 OpenLaunch 放在同一父目录。安装 Node.js 24 和 Chrome 或 Edge，在 OpenLaunch 目录执行一次 `npm ci`。Windows 也可直接把**你自己导出的** ZIP 或 JSON 拖到 [promote.cmd](promote.cmd)，脚本在缺少依赖时执行 npm ci。

```sh
node promote.mjs path/to/my-demo.zip ../OpenLaunch
```

脚本只读取项目 JSON，根据前 12 步创建本地演示和镜头，生成横竖视频、海报、动图、字幕和平台文案。需要 2 至 32 步，输入文件不超过 64 MiB。结果在 OpenLaunch/data/packs 下。相同项目复用已有版本。工作台可以审核、排期和分发。生成命令不会发布内容。用完后请按需清理本机 OpenLaunch 中的项目副本、媒体和文案。

如果要推广 ClickReel 本身，把 [openlaunch.json](openlaunch.json) 放进 OpenLaunch/projects 并改名为 clickreel.json。填写自己的公开 url 和 repo 后，在 OpenLaunch 执行 `node cli.js generate clickreel intro v1.0.1`。更新素材后换版本号。首次公开前请自行确认仓库地址和发布渠道。

## License

MIT. See [LICENSE](LICENSE), [fflate](fflate-LICENSE.txt), [Noto](fonts/noto-LICENSE.txt) and [Space Grotesk](fonts/space-grotesk-LICENSE.txt). Sample screenshots were captured from the OpenLaunch Palette example.
