/* Draw the decisionFit inference loop and export a self-contained vector diagram.
   The replay controls own the active episode, checkpoint and observation index. */
const ink = {
  white: "#f3f5f6",
  muted: "#acb6c4",
  blue: "#84baff",
  lime: "#c0f56d",
  aqua: "#59dfbc",

  bg: "#0e1013",
};

/** Place a baseline-aligned diagram label. Inputs are fixed labels and formatted numbers. */
function svgLabel(x, y, value, size = 15, color = ink.white, weight = 500, anchor = "start") {
  return `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" font-weight="${weight}" text-anchor="${anchor}">${value}</text>`;
}

/** Show the two affine transforms and their intervening SiLU, with schematic node counts. */
function drawMLP(widths) {
  const columns = widths.map((n, j) => {
    const count = n === 4 ? 4 : n === 2048 ? 7 : 5;
    return Array.from({ length: count }, (_, k) => [53 + 124 * j, 111 + 11 * (k - (count - 1) / 2)]);
  });
  let lines = "",
    nodes = "";
  for (const [j, column] of columns.entries()) {
    for (const [x, y] of column) {
      for (const [a, b] of columns[j + 1] || []) {
        lines += `<path d="M${x} ${y}L${a} ${b}"/>`;
      }
      nodes += `<circle cx="${x}" cy="${y}" r="3.7" fill="${j === 1 ? ink.white : ink.lime}"/>`;
    }
    nodes += svgLabel(column[0][0], 168, widths[j], 16, ink.white, 650, "middle");
  }
  return (
    `<g stroke="${ink.lime}" opacity=".23" stroke-width=".9">${lines}</g>${nodes}` +
    svgLabel(110, 83, "Linear", 12, ink.muted, 500, "middle") +
    svgLabel(239, 83, "Linear", 12, ink.muted, 500, "middle") +
    svgLabel(177, 79, "SiLU", 12, ink.lime, 600, "middle")
  );
}

/** Show a real pre-action RGB frame and the speed sent to the camera policy. */
function drawObservation(t, image) {
  return (
    `<image href="${image}" x="20" y="69" width="166" height="93.375" clip-path="url(#rgb)"/>` +
    svgLabel(202, 88, "前视 RGB", 15, ink.white, 600) +
    svgLabel(202, 111, "512 × 288", 14, ink.muted) +
    svgLabel(202, 149, fmt(t.speed) + " m/s", 21, ink.aqua, 600) +
    svgLabel(20, 197, "系统提示 + 驾驶历史 + 当前观测", 15, ink.muted)
  );
}

/** Highlight the sole readout at the last of 32 processed content positions. */
function drawBackbone() {
  const tokens = Array.from(
    { length: 32 },
    (_, j) =>
      `<rect x="${21 + j * 9.85}" y="110" width="7" height="23" rx="2" fill="${j === 31 ? ink.lime : "#46698d"}"/>`,
  ).join("");
  return (
    svgLabel(20, 83, "视觉编码 → 语言模型自回归生成", 15, ink.muted) +
    tokens +
    svgLabel(20, 156, "1", 13, ink.muted) +
    svgLabel(172, 156, "16", 13, ink.muted, 500, "middle") +
    svgLabel(334, 156, "32", 13, ink.lime, 700, "end") +
    svgLabel(20, 197, "读取第 32 个 token 的状态", 15, ink.white, 550) +
    svgLabel(334, 197, "h₃₂ · 2048 维", 17, ink.lime, 600, "end")
  );
}

/** Compare the requested four controls with the simulator's executed receipt. */
function drawControls(t) {
  const names = ["转向", "油门", "制动", "倒挡"];
  const rows = names.map((name, j) => {
    const y = 106 + 25 * j;
    const display = (v) => (j === 3 ? (v ? "开" : "关") : j === 0 ? fmt(v, 4) : fmt(100 * v, 1) + "%");
    return (
      svgLabel(20, y, name, 15, ink.muted) +
      svgLabel(196, y, display(t.action[j]), 16, ink.white, 550, "end") +
      svgLabel(332, y, display(t.executed[j]), 16, ink.aqua, 550, "end")
    );
  });
  return (
    svgLabel(20, 78, "控制量", 14, ink.muted) +
    svgLabel(196, 78, "模型指令", 14, ink.muted, 500, "end") +
    svgLabel(332, 78, "执行回执", 14, ink.aqua, 500, "end") +
    rows.join("")
  );
}

/** Show which past turns are available in the current eight-observation window. */
function drawHistory(index) {
  const n = Math.min(index, 7);
  const blocks = Array.from({ length: 8 }, (_, j) => {
    const x = 20 + 40 * j,
      active = j >= 7 - n;
    const fill = j === 7 ? ink.aqua : active ? "#30584f" : "#252a31";
    return (
      `<rect x="${x}" y="78" width="34" height="42" rx="5" fill="${fill}"/>` +
      svgLabel(
        x + 17,
        104,
        j === 7 ? "t" : active ? "−" + (7 - j) : "·",
        14,
        j === 7 ? ink.bg : ink.white,
        600,
        "middle",
      )
    );
  });
  return (
    blocks.join("") +
    svgLabel(20, 148, `当前窗口含 ${n} 步历史和 1 帧当前观测`, 15) +
    svgLabel(20, 178, "历史保留图像、车速、文字和动作向量", 14, ink.muted) +
    svgLabel(20, 200, "执行后写入，下一步最多保留 7 步历史", 14, ink.muted)
  );
}

/** Specify the six modules in causal order, distinguishing trainable parameters from signals. */
function blocksFor(t, image, index) {
  const { aqua, blue, lime, muted } = ink;
  return [
    ["观测输入", "10 Hz", aqua, drawObservation(t, image)],
    ["Qwen3-VL-2B-Instruct", "冻结", blue, drawBackbone()],
    [
      "动作解码器 · MLP",
      "可训练 · 2.10 M",
      lime,
      drawMLP([2048, 1024, 4]) + svgLabel(20, 198, "h₃₂ → 4 个原始值 → 控制指令", 15, muted),
    ],
    ["CARLA 执行", "0.1 s / 步", aqua, drawControls(t)],
    [
      "动作编码器 · MLP",
      "可训练 · 0.53 M",
      lime,
      drawMLP([4, 256, 2048]) + svgLabel(20, 198, "回执归一化后编码，再加动作类型向量", 14, muted),
    ],
    ["滚动历史", "最多 8 帧", aqua, drawHistory(index)],
  ];
}

/** Frame one module with a number, a title and its training status or timing. */
function diagramNode([name, tag, color, content], j, x, y) {
  const fill = color === ink.blue ? "#162233" : color === ink.lime ? "#1b241a" : "#181c21";
  return `<g transform="translate(${x} ${y})">
    <rect width="354" height="220" rx="15" fill="${fill}" stroke="${color}" stroke-opacity=".38"/>
    ${svgLabel(19, 37, "0" + (j + 1), 15, color, 700)}
    ${svgLabel(52, 38, name, j === 1 ? 18 : 20, ink.white, 650)}
    ${svgLabel(334, 37, tag, 14, color, 600, "end")}
    <path d="M20 55H334" stroke="${color}" opacity=".2"/>${content}</g>`;
}

/** Connect the two rows in a loop, or stack the same modules on narrow screens. */
function diagramEdges(mobile) {
  if (mobile) {
    return (
      Array.from(
        { length: 5 },
        (_, k) =>
          `<path d="M189 ${339 + 262 * k}v26" marker-end="url(#arrow)" stroke="${ink.muted}" stroke-width="2"/>`,
      ).join("") + svgLabel(189, 1684, "↻  加入下一帧观测，回到 01", 16, ink.aqua, 600, "middle")
    );
  }
  return (
    `<g fill="none" stroke="${ink.muted}" stroke-width="2" marker-end="url(#arrow)">
    <path d="M373 200h45"/><path d="M794 200h45"/><path d="M1031 318v43"/>
    <path d="M847 485h-45"/><path d="M426 485h-45"/><path d="M189 369v-43"/>
    </g>` +
    svgLabel(202, 347, "下一步", 14, ink.aqua, 600) +
    svgLabel(1046, 347, "执行动作", 14, ink.muted, 550) +
    svgLabel(
      610,
      347,
      "每次决策读取 1 个隐藏状态   ·   执行 1 组动作   ·   写入 1 条回执",
      16,
      ink.white,
      550,
      "middle",
    )
  );
}

/** Build a portable SVG of the selected closed-loop step. Use a horizontal layout for export. */
function architectureSVG(t, image, index, caption, mobile) {
  const width = mobile ? 378 : 1220,
    height = mobile ? 1708 : 622;
  const points = [
    [12, 90],
    [433, 90],
    [854, 90],
    [854, 375],
    [433, 375],
    [12, 375],
  ];
  const nodes = blocksFor(t, image, index).map((spec, j) => {
    const [x, y] = mobile ? [12, 112 + 262 * j] : points[j];
    return diagramNode(spec, j, x, y);
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="diagram-title diagram-desc" font-family="Arial, PingFang SC, Microsoft YaHei, Noto Sans CJK SC, sans-serif">
    <title id="diagram-title">RTRA-VLA 闭环驾驶架构</title>
    <desc id="diagram-desc">冻结的 Qwen 读取当前观测和历史。第 32 个 token 的隐藏状态经动作解码器输出四维控制，CARLA 的回执由动作编码器写入下一轮历史。</desc>
    <defs>
      <clipPath id="rgb"><rect x="20" y="69" width="166" height="93.375" rx="7"/></clipPath>
      <marker id="arrow" markerWidth="7" markerHeight="7" refX="5" refY="3.5" orient="auto"><path d="M0 0L6 3.5L0 7Z" fill="${ink.muted}"/></marker>
    </defs>
    <rect width="100%" height="100%" fill="${ink.bg}"/>
    ${svgLabel(14, 36, "RTRA-VLA   /   闭环驾驶", 21, ink.white, 650)}
    ${svgLabel(14, 62, caption, 14, ink.muted)}
    ${svgLabel(mobile ? 14 : 1206, mobile ? 89 : 48, "冻结主干  2.13 B     /     可训练参数  2.63 M", mobile ? 14 : 16, ink.white, 550, mobile ? "start" : "end")}
    ${diagramEdges(mobile)}${nodes.join("")}</svg>`;
}

/** Capture the chosen replay position before rendering or asynchronously embedding the image. */
function architectureStep() {
  const t = ep.ticks[i];
  const episode = label(stage) + " · 道路 " + scene + " · " + caseText[task];
  return { t, index: i, image: frame(stage, key(), i), episode, caption: episode + " · #" + t.frame };
}

/** Synchronize the diagram, slider and episode label with the autonomous replay. */
function renderArchitecture() {
  const { t, index, image, episode, caption } = architectureStep();
  $("arch-episode").textContent = episode;
  $("arch-position").textContent = `${index + 1} / ${ep.ticks.length}`;
  $("arch-scrub").max = ep.ticks.length - 1;
  $("arch-scrub").value = index;
  $("arch-plot").innerHTML = architectureSVG(
    t,
    image,
    index,
    caption,
    matchMedia("(max-width:940px)").matches,
  );
}

/** Embed the observation so the SVG also opens without a network connection. */
async function saveArchitecture() {
  const { t, index, image, caption } = architectureStep();
  const button = $("arch-save");
  button.disabled = true;
  try {
    const response = await fetch(image);
    if (!response.ok) throw Error("Frame " + t.frame + " HTTP " + response.status);
    const reader = new FileReader();
    const embedded = await new Promise((resolve, reject) => {
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      response.blob().then((blob) => reader.readAsDataURL(blob), reject);
    });
    const svg = architectureSVG(t, embedded, index, caption, false);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
    a.download = `RTRA-VLA-architecture-${t.frame}.svg`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    button.textContent = "下载架构图 ↓";
  } catch (error) {
    console.error(error);
    button.textContent = "下载失败，重试";
  } finally {
    button.disabled = false;
  }
}
