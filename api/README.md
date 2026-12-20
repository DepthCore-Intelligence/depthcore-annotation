# DepthCore 3D Ego-Vision Annotation API 接入指南 (v1.0)

## 1. 设计理念与交互模式

- **OSS 路径引用 + 异步批量作业**：您将数据按结构化目录存放在 **阿里云华东 1（杭州）OSS**，通过 HTTPS 提交输入/输出 OSS 路径与所需任务列表（`depth` / `hand` / `slam` 任意组合）。
- **零公网大文件流量费**：控制面 HTTPS 请求仅传输数 KB 的 JSON 指令（不计流量费）；所有视频与深度大文件均在**杭州地域内网**直读直写（`¥0/GB`）。
- **黑盒干净交付**：服务端只把您请求的最终 30 Hz 产物 + 定量质检报告 `qa_report.json` + 签名清单 `delivery_manifest.json` 原子写入 `<output_oss_uri>/<clip>/generations/<t>/`，绝不泄漏任何中间文件，绝不产生半成品目录污染。

---

## 2. 快速上手（3 行 Python SDK）

SDK 为纯 Python 标准库实现（零第三方依赖、无权重），可直接安装：

```bash
pip install "git+https://github.com/DepthCore-Intelligence/depthcore-annotation.git#subdirectory=api/sdk"
```

```python
from depthcore_annotation import DepthCoreClient

client = DepthCoreClient(
    base_url="https://<GATEWAY_ENDPOINT>",
    api_key="<YOUR_API_KEY>",
    api_secret="<YOUR_API_SECRET>",
)

# 1. 预检 + 报价（锁定输入快照、校验杭州内网免费传输、输出精确明细）
quote = client.estimate(
    input_uri="oss://depthcore/raw/batch01/",
    output_uri="oss://depthcore/out/batch01/",
    camera_type="stereo",          # "stereo" (双目) 或 "mono" (单目)
    tasks=["depth", "slam"],       # ["depth"], ["hand"], ["slam"] 任意组合
    checker_profile="tier1_standard",
)
print(f"Clips={quote.clip_count}, Transfer={quote.transfer_mode}, Est=¥{quote.estimated_total_cny}")

# 2. 幂等提交 + 自动轮询等待完成
result = client.submit(quote_id=quote.quote_id).wait(poll_interval=30)
for clip in result["clips"]:
    print(clip["clip_id"], clip["status"], clip["delivery_oss_uri"], clip["qa_verdict"])
```

---

## 3. 核心 API 端点一览（仅 4 个业务端点）

| 端点 | 方法 | 作用 |
| :--- | :---: | :--- |
| `/v1/batches/estimate` | `POST` | 预检输入目录结构、校验杭州内网传输、返回片段数/总时长/分项报价与 `quote_id`（30 分钟有效） |
| `/v1/batches` | `POST` | 必填 `Idempotency-Key` 幂等提交批次，秒级返回 `202` + `batch_id` + `job_ids` |
| `/v1/batches/{batch_id}` | `GET` | 查询批次整体进度、逐条片段状态、原子交付路径 `generations/<t>/`、`qa_report.json` 路径及实时/终态账单 |
| `/v1/batches/{batch_id}/actions` | `POST` | 执行 `cancel`（取消未完成项）或 `retry_failed`（仅重跑失败项，已成功项绝不重复计费） |

---

## 4. OSS 输入与输出目录规范

### 输入目录（支持单片段或批量多片段，单批上限 200 条，单条上限 180 min / 32 GiB）

- **双目 (`camera_type="stereo"`)**：每个片段目录需包含 `left.mp4`、`right.mp4`、`calibration.json`、`timestamps.json`（可选 `imu.json`、`clip.json`）。
  - **双目外参方向自动适配与鱼眼校正兼容**：`calibration.json` 支持标准 ROS/TF 外参（`stereo.rotation` + `stereo.translation`，表示 `T_{parent <- child}`）与 OpenCV 矩阵外参（`stereo.R` + `stereo.T`，默认 `T_{right <- left}`）。只要同时提供 `left.frame_id`、`right.frame_id` 及 `stereo.parent_frame_id`、`stereo.child_frame_id`，服务端会自动按 `frame_id` 判定方向并转换到 OpenCV `stereoRectify` 坐标系（在 `clip_meta.json` 的 `geometry_960x540.extrinsics_direction` 中留档；冲突则在 `estimate` 预检直接拦截）。针对部分鱼眼畸变系数导致 OpenCV 默认自动缩放焦距塌陷的情况，服务端会自动保留精确双目极线旋转 `R1/R2` 并切换为中心针孔投影矩阵 `P1/P2` 兼容处理；若标定参数本身不可校正，则在 `estimate` 预检阶段直接返回 `422 INPUT_CALIBRATION_RECTIFY_DEGENERATE`。
- **单目 (`camera_type="mono"`)**：每个片段目录需包含 `head.mp4`、`calibration.json`、`timestamps.json`（可选 `depth.zip` 传感器深度标定包、`imu.json`、`clip.json`）。
- **预检与完整性校验（零 GPU 消耗提前拦截）**：`estimate` 阶段会自动完成输入目录完整性校验及零下载元信息预检（MP4 视频轨/分辨率/时长/双目帧数差、`calibration.json` 内外参与 `frame_id` 一致性、`timestamps.json`、可选 `clip.json` / `imu.json` / 单目 `depth.zip` 安全结构）。任意缺失主视频、元数据或标定冲突的残缺片段均不会静默跳过或浪费算力，直接返回 `HTTP 422` 并在 `detail.invalid_clips` 中列出全部异常片段清单。

### 原子输出目录（`<output_oss_uri>/<clip_rel>/generations/<t>/`）

| 文件 | 何时交付 | 格式说明 |
| :--- | :--- | :--- |
| `clip_meta.json` | 始终交付 | 标定参数、960×540 相机内参 `K`、原生帧率、分块边界与统一世界系元信息 |
| `chunks/chunk_xxx/depth.zl16` | 请求含 `depth` | 30 Hz 960×540 完整无掩膜绝对深度（Log16+Zstd，单位米；无效值解码为 `NaN`，常规高精度区间 `[0.05, 100.0] m`；通用过滤建议 `np.isfinite(z) & (z >= 0.05) & (z <= 100.0)` 剔除极少量视差趋零的百米以上极远点，下游如室内/手部操作等任务可按自身工作空间再按需截断） |
| `camera_pose.npz` + `chunks/chunk_xxx/camera_pose.npz` | 请求含 `slam` | 整片连续无分块重置的 6-DoF 相机位姿 `c2w (N,4,4)` float64 + 逐块严格切片 |
| `chunks/chunk_xxx/hand_camera.npz` | 请求含 `hand` | 30 Hz MANO 21 关节 3D/2D 坐标（`joints3d`, `joints2d`, `valid`, `K`, `t_ns`） |
| `qa_report.json` | 始终交付 | Tier-1 定量质检报告（含 Depth / SLAM / Hand 分项物理指标与总判定 `PASS/WARN/FAIL`） |
| `delivery_manifest.json` | 始终交付（最后写入） | 交付文件清单与服务端 HMAC-SHA256 签名（可用于后续免深度费复用） |

---

## 5. 计费标准与非内网传输保护策略

### 标注计费（按原始有效视频时长精确到秒计费；失败/取消项计费 `¥0.00`）

基准单价：**Hand `¥8/h` · Depth `¥9/h` · SLAM `¥12/h`**（Hand 与 SLAM 内部依赖高精深度，未提供已验签 `existing_depth_oss_uri` 时直接叠加 Depth 单价）：

| 请求 `tasks` | 默认单价（含内部深度） | 复用已验签 Depth 单价 |
| :--- | :---: | :---: |
| `["depth"]` | `¥9 / h` | — |
| `["hand"]` | `¥17 / h` | `¥8 / h` |
| `["slam"]` | `¥21 / h` | `¥12 / h` |
| `["hand", "slam"]` | `¥29 / h` | `¥20 / h` |
| `["depth", "hand"]` | `¥17 / h` | — |
| `["depth", "slam"]` | `¥21 / h` | — |
| `["depth", "hand", "slam"]` | `¥29 / h` | — |

### 非杭州内网传输检测与计费

- 服务端在 `estimate` 阶段自动调用阿里云 OSS `GetBucketLocation` 与杭州内网探活。
- **华东 1（杭州）桶**：VPC 内网直连，**传输费 `¥0.00/GB`**。
- **非杭州桶或公网路径**：默认**硬拦截**（返回 `HTTP 422 NON_INTERNAL_TRANSFER_BLOCKED`）；仅当双方开通白名单且请求显式传 `allow_non_internal_transfer=true` 时放行，按双向实际字节加收 **`¥0.50/GB`**（默认单批硬熔断上限 `500 GB`）。

---

## 6. 产能、参数对速度影响与加急预约说明

| 指标 | 标准常态产能（弹性基准） | 临时加急扩容上限 | 加急预约要求 |
| :--- | :--- | :--- | :--- |
| **双目全套（30 Hz, ≤1080p）** | `~100 – 136 源小时 / 天` | `270 – 540 源小时 / 天` | 提前 `24 – 48 小时` 预约 |
| **单目全套（30 Hz, ≤1080p）** | `~75 – 100 源小时 / 天` | `200 – 400 源小时 / 天` | 提前 `24 – 48 小时` 预约 |
| **仅 Depth + SLAM（双目）** | `~160 – 220 源小时 / 天` | `400 – 800 源小时 / 天` | 提前 `24 – 48 小时` 预约 |

- **帧率与分辨率影响**：标注吞吐与总帧数近似线性相关（`15 Hz` 处理速度约为 `30 Hz` 的 `2×`）；输入分辨率支持 `≤ 1920×1080`，内部统一输出 `960×540` 标定几何；单目携带 `depth.zip` 传感器标定包时会额外执行整片尺度标定，整体吞吐约比无标定包低 `~5%–8%`。

---

## 7. 鉴权签名与安全规范

所有 `/v1/batches*` 请求均需携带 4 个请求头：
- `X-DC-Key`: 租户 API Key
- `X-DC-Timestamp`: 当前 Unix 时间戳（秒，允许 `±300s` 漂移）
- `X-DC-Nonce`: 每次请求唯一随机串（`8..128` 字符，防重放）
- `X-DC-Signature`: `HMAC_SHA256(api_secret, f"{METHOD}\n{PATH_WITH_QUERY}\n{TIMESTAMP}\n{NONCE}\n{SHA256_HEX(body)}")`
