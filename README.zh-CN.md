# @maigic/blogtool

将 Markdown 中的本地图片上传到 S3/R2 存储，自动添加水印并替换链接。

## 功能特性

- 扫描 Markdown 文件中的本地图片引用（`![alt](path)` 和 `<img src="path">`）
- 上传图片到任意 S3 兼容存储（Cloudflare R2、AWS S3、MinIO 等）
- 自动添加水印，支持自定义透明度、大小和位置
- 基于 MD5 哈希的跨文件去重
- 自动将本地路径替换为公开 URL
- 支持 CLI 和编程接口

## 安装

```bash
npm install @maigic/blogtool
```

## 快速开始

### 1. 初始化配置

```bash
npx blogtool init
```

此命令会在当前目录生成 `blogtool.config.mjs`，包含所有可用选项和注释说明。

### 2. 配置存储凭证

编辑 `blogtool.config.mjs` 填写 S3/R2 凭证，或设置环境变量：

```bash
export R2_ACCOUNT_ID=your_account_id
export R2_ACCESS_KEY_ID=your_access_key
export R2_SECRET_ACCESS_KEY=your_secret_key
export R2_BUCKET=your_bucket
```

### 3. 预览并上传

```bash
# 预览将要处理的图片
npx blogtool --dry-run

# 上传图片并替换链接
npx blogtool

# 处理单个文件
npx blogtool -f src/content/blog/my-post.md

# 使用自定义配置文件
npx blogtool -c ./custom.config.mjs
```

## CLI 参考

```
Usage: blogtool [options] [command]

将 Markdown 中的本地图片上传到 S3/R2，支持水印和链接替换

Commands:
  init [options]       生成配置文件模板

Options:
  -c, --config <path>   配置文件路径 (默认: "blogtool.config.mjs")
  --dry-run             预览模式，不上传
  -f, --file <path>     处理单个 Markdown 文件
  -V, --version         输出版本号
  -h, --help            显示帮助信息
```

### init

```
Usage: blogtool init [options]

生成配置文件模板

Options:
  -o, --output <path>   输出文件路径 (默认: "blogtool.config.mjs")
  -h, --help            显示帮助信息
```

## 编程接口

```js
import { processImages } from "@maigic/blogtool";

const result = await processImages({
  storage: {
    endpoint: "https://xxx.r2.cloudflarestorage.com",
    credentials: {
      accessKeyId: "...",
      secretAccessKey: "...",
    },
    bucket: "my-bucket",
    publicDomain: "img.example.com",
  },
  watermark: {
    imagePath: "./logo.svg",
  },
  markdown: {
    dirs: ["./src/content/blog"],
  },
  dryRun: false,
});

console.log(`已上传: ${result.uploaded}, 已跳过: ${result.skipped}`);
```

## 配置说明

### storage

| 选项 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| `endpoint` | `string` | 是 | - | S3 兼容端点 URL |
| `region` | `string` | 否 | `"auto"` | 区域 |
| `credentials.accessKeyId` | `string` | 是 | - | Access Key ID |
| `credentials.secretAccessKey` | `string` | 是 | - | Secret Access Key |
| `bucket` | `string` | 是 | - | 存储桶名称 |
| `publicDomain` | `string` | 是 | - | 公开访问域名 |
| `keyPrefix` | `string` | 否 | `"blog"` | 存储键前缀 |

上传文件的存储路径为 `{keyPrefix}/{hash[0:2]}/{hash}{ext}`，例如 `blog/4e/4ea7a...png`。

### watermark

| 选项 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| `imagePath` | `string` | 是 | - | 水印图片路径（SVG 或 PNG） |
| `opacity` | `number` | 否 | `0.15` | 透明度 (0-1) |
| `maxSize` | `number` | 否 | `120` | 水印最大尺寸（像素） |
| `minImageSize` | `number` | 否 | `400` | 图片短边小于此值时跳过水印 |
| `padding` | `number` | 否 | `16` | 距边缘间距（像素） |
| `position` | `string` | 否 | `"bottom-left"` | `bottom-left`、`bottom-right`、`top-left`、`top-right` |

水印大小按图片短边的 8% 动态缩放，上限为 `maxSize`。

SVG 水印会自动提取 path 元素，以白色和指定透明度重新渲染，背景矩形会被自动移除。

### markdown

| 选项 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| `dirs` | `string[]` | 是 | - | 扫描 Markdown 文件的目录 |
| `filePattern` | `string` | 否 | `"**/*.md"` | 文件匹配模式（当前支持递归标志） |

## 工作原理

1. 扫描配置目录中的 Markdown 文件
2. 提取本地图片路径（相对或绝对路径，排除 http/data URI）
3. 读取每张图片，按需通过 Sharp 添加水印
4. 计算处理后图片的 MD5 哈希
5. 通过 HEAD 请求检查文件是否已存在于存储中
6. 新文件上传，已有文件跳过
7. 将 Markdown 中的本地路径替换为公开 URL
8. 将更新后的 Markdown 写回磁盘

## 常见问题

### Cloudflare R2 配置

1. 在 Cloudflare 控制台创建 R2 存储桶
2. 进入 **管理 R2 API 令牌**，创建具有"对象读写"权限的令牌
3. 复制端点、Access Key ID 和 Secret Access Key
4. 可选：为存储桶绑定自定义域名以供公开访问

### 支持 AWS S3 / MinIO 吗？

支持，任何 S3 兼容存储均可使用，只需设置对应的 `endpoint` 和 `region`。

## 许可证

MIT
