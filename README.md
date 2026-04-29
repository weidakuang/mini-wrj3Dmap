# DJI Mini 5 Pro 航点规划台

这是一个 DJI Mini 5 Pro 航点规划台项目，包含网页版前端与 macOS `.app` 打包版本。

## 当前状态

项目文件已在 ChatGPT 沙盒中完成解压与整理，但当前 GitHub 连接工具只支持写入 UTF-8 文本文件，不支持直接批量上传本地目录，也不能直接上传二进制文件，例如：

- `.png`
- `.icns`
- `.zip`
- macOS `.app` 内的完整资源包

因此此仓库先被初始化为项目仓库。完整项目建议从整理好的压缩包解压后，通过 GitHub 网页或本地 Git 上传。

## 推荐目录结构

```text
app/
  index.html
  styles.css
  app.js
  favicon.svg
  vendor/
    leaflet.js
    leaflet.css
    jszip.min.js
    images/

macos/
  DJI Mini 5 Pro 航点规划台.app/
```

## 本地运行网页版

```bash
cd app
python3 -m http.server 8000
```

然后访问：

```text
http://localhost:8000
```

## 上传建议

最稳方式：

```bash
git clone https://github.com/weidakuang/mini-wrj3Dmap.git
cd mini-wrj3Dmap
# 把解压后的 app/ 和 macos/ 拖进这个目录
git add .
git commit -m "Upload DJI Mini 5 Pro waypoint planner"
git push
```
