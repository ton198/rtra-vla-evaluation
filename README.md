# RTRA-VLA · CARLA Town03

[交互评测](https://ton198.github.io/rtra-vla-evaluation/) · [训练前后对比视频](https://ton198.github.io/rtra-vla-evaluation/comparison.mp4) · [48 个闭环回合 CSV](https://ton198.github.io/rtra-vla-evaluation/episodes.csv)

本仓库仅发布实验 101 的仿真回放和评测数据。运行 ID 为 `20261220T081911Z-f110773-s42-decisionFit`。四个阶段在相同的四条留出道路上各跑三种任务，闭环轨迹独立。专家对照页使用 304 帧相同观测。单种子结果受仿真重置波动影响。

网页由 index.html、style.css 和 app.js 组成。data.js 保存逐帧观测、动作、模型输出和汇总指标。frames/ 按阶段、场景和步序存放 1,449 张 WebP 相机图。comparison.mp4 按仿真时间以半速对比训练前和 Online-1。episodes.csv 记录各回合结果。.nojekyll 让 GitHub Pages 直接提供静态文件。

[模型架构](https://ton198.github.io/rtra-vla-evaluation/#architecture) 由 architecture.js 绘制。可从仿真回放选择道路和任务，切换到架构图查看对应阶段的相机图像、速度、模型指令和 CARLA 执行回执。拖动时间轴可逐帧更新，并能导出内嵌相机画面的独立 SVG。网络节点数量仅作示意，层宽按 decisionFit 的模型配置标注。
