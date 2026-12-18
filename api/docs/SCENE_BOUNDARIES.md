# 三类标注难点场景边界与采集/质检标签协作指南

> 用于辅助标注上游采集过滤、质检员新增风险场景标签，以及下游数据分级交付。

---

## 一、三类标注难点场景对照表

| 标注类型 | 核心影响因素 | 高风险难点场景 | 典型退化表现 | 建议采集/标签对策 |
| :--- | :--- | :--- | :--- | :--- |
| **Depth（深度）** | 光照条件、空气介质、表面反射特性 | 1. 极暗光/夜间强噪点<br>2. 强逆光/过曝窗面<br>3. 浓烟/大量扬尘/水雾<br>4. 大面积镜面、玻璃、金属高反光、纯白无纹理墙面 | 弱纹理/镜面区域深度平滑或偏移；扬尘粒子产生近距前景伪影 | 质检员标注 `low_light` / `heavy_dust` / `mirror_glass` 标签；优先保证镜头清洁与均匀补光 |
| **SLAM（相机位姿）** | 光照、纹理丰富度、角速度与帧率匹配 | 1. 快速大幅度扭头且帧率较低（如 `15 Hz`）<br>2. 极暗光/强运动模糊<br>3. 长时间贴近纯白桌面/无纹理墙面<br>4. 镜头被手/物体大面积遮挡 | 帧间特征点断链、局部漂移或瞬移风险上升；低帧率快转时插值误差增大 | 强运动场景建议固定 **`30 Hz`** 采集并同步提供有效 `imu.json`；标记 `fast_head_turn` / `lens_occluded` |
| **Hand（3D 手部）** | 动作速度、遮挡比例、手部外观差异 | 1. 极高速甩手导致的严重运动模糊<br>2. 双手紧贴交叉或被大型工具/织物完全遮挡<br>3. 厚重特殊工业手套/反光橡胶手套<br>4. 手部贴近镜头 `< 15 cm` 截断或画面边缘半出画 | 关键点置信度下降、遮挡帧短时缺失或指尖精度波动 | 标记 `gloved_hand` / `heavy_occlusion` / `high_motion_closeup`（可在 API 中选 `checker_profile="tier1_high_motion"`） |

---

## 二、建议随数据维护的场景标签与质检档位

建议在采集或上游质检流程中记录以下轻量布尔/枚举标签（可按需写入片段 `clip.json` 的 `scene_tags` 字段作为元数据透传留档），用于下游按场景分层分析；针对近景高频大幅度手部动作场景，提交 API 时请直接指定 `checker_profile="tier1_high_motion"` 以启用高运动物理阈值：

- **光照与环境**：`normal_lighting`, `low_light`, `strong_backlight`, `heavy_dust_or_smoke`, `mirror_or_glass`
- **运动与帧率**：`normal_motion`, `high_motion_closeup`, `fast_head_turn`
- **手部特征**：`bare_hands`, `gloved_hand`, `heavy_hand_occlusion`, `multi_person_hands`
