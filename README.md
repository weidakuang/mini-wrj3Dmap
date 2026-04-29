# DJI Mini 5 Pro 航点规划台

这是一个 DJI Mini 5 Pro 航点规划台项目，包含网页版前端与 macOS `.app` 打包版本。

## 项目结构

```text
app/                                # 网页版核心文件
  index.html
  styles.css
  app.js
  favicon.svg
  vendor/                           # Leaflet、JSZip 等本地依赖

macos/DJI Mini 5 Pro 航点规划台.app/  # macOS 应用包
```

## 本地运行网页版

直接打开：

```text
app/index.html
```

或者在项目根目录启动一个本地静态服务器：

```bash
python3 -m http.server 8000
```

然后访问：

```text
http://localhost:8000/app/
```

## 说明

- `app/` 是主要源码目录。
- `macos/` 中保留了原始 `.app` 应用包结构。
- vendor 依赖已随项目一起保存，方便离线运行。
