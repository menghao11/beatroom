# BEATROOM 鼓房

一个中文的第一人称 3D 架子鼓练习网页。四节课程从均匀的四分音符开始，逐步加入摇滚节奏、切分底鼓和四小节过门。

- 可点击鼓面或使用键盘演奏。J 踩镲，F 军鼓，V 底鼓，G / H / K 通鼓，D 碎音镲，L 叮叮镲。
- 点击「听节奏示范」先听完整乐句。按空格开始练习，等四拍预备结束后跟随光标。每轮四小节，准确率达到 75% 即完成本课，进度保存在浏览器。
- 准拍得 100 分，判定窗口内偏早或偏晚得 70 分。每轮连击达到 5、10、15 时，单次得分分别变为 2、3、4 倍。漏击或敲错会打断连击。完整练习结束后记录本课最高分。
- 自由演奏可以配合可调速节拍器使用。拖动鼓房切换视角，点击右下角按钮恢复视角。

## 本地运行

```sh
npm ci
npm run dev
```

运行 `npm run build` 生成 `dist/`。构建使用相对资源路径，可以部署到 GitHub Pages 的项目子路径。

## 编辑鼓组

用 Blender 打开 `assets/drum-studio.blend`。编辑后，以 glTF Binary 格式导出到 `public/models/drum-studio.glb`。保留鼓组顶层对象名称，网页用它们识别点击目标。也可以从项目根目录运行 `blender --background --factory-startup --python tools/model.py` 重新生成模型。网页以 Three.js 渲染鼓组，并通过 Web Audio 逐个合成鼓和镲的声音。
