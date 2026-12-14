# ImageCoder：Nginx 與 Docker

這個 image 包含 Nginx 和建置後的 ImageCoder（index.html、JavaScript、CSS、圖片、Dify 教學），不包含 Node.js 開發伺服器、Git 歷史、本機測試腳本、資料庫或 API 金鑰。瀏覽器執行 React；Nginx 提供靜態檔案。

請在 ImageCoder 專案根目錄執行下列指令。Docker Desktop 需使用 Linux containers。

## 先用 docker run 測試

```sh
docker build -t imagecoder:local .
docker run -d --name imagecoder-local -p 127.0.0.1:18081:80 imagecoder:local
docker exec imagecoder-local nginx -t
docker logs --tail 30 imagecoder-local
```

開啟 http://localhost:18081/ 。尚未從 Launcher 授權時，首頁顯示 EHR Connection Required 是預期行為。

http://localhost:18081/launch/ 應顯示 Missing client_id；教學在 http://localhost:18081/dify-info.html 。

## EHR Launch 註冊

| 設定 | 值 |
| --- | --- |
| Client type | Public |
| Launch mode | EHR |
| Application launch URL | http://localhost:18081/launch/?client_id=YOUR_CLIENT_ID |
| Allowed redirect URI | http://localhost:18081/ |

替換 client ID，從 digiRunner Launcher 啟動並傳入 iss、launch。瀏覽器仍需能連線到 digiRunner，token／FHIR 端點也需允許這個 origin 的 CORS。這個容器不會自動啟動 digiRunner 或 HAPI。院方部署需改為院方實際 HTTPS 網址；localhost 指的是操作瀏覽器的那台電腦。

預設只將 port 綁定本機 127.0.0.1，不開放給其他電腦。若修改 port，啟動 URL 與 Redirect URI 也要一起調整。內部 80 是容器的 Nginx port。

## Docker Compose

docker run 的容器和 Compose 使用同一個 port，請先停止前者：

```sh
docker stop imagecoder-local
docker compose up -d --build
docker compose ps
docker compose logs --tail 30 imagecoder
```

停止 Compose：

```sh
docker compose down
```

本服務沒有資料庫或 volume；停止容器不會刪除 digiRunner／HAPI 的資料。

## 匯出與離線啟動

```sh
docker save -o imagecoder-local.tar imagecoder:local
```

接收端載入 tar 後可直接 docker run，或使用一起交付的 compose.yaml（不用重新 build）：

```sh
docker load -i imagecoder-local.tar
docker compose up -d --no-build
```

匯出前請記錄 image tag、應用程式 commit 和目標 CPU 架構。這個 image 是執行 Docker build 的平台架構；不同 CPU 架構需另外建置。tar 不應提交 Git。

## AI 分析範圍

目前這個容器先提供靜態網站、SMART Launch 入口及授權後的 Mock 展示。沒有部署 Vercel 的 api/proxy.js，也沒有任意目標轉發功能。/api/proxy 明確回傳 501 JSON，避免誤以為真實 AI 已串接。

萬芳的 digiRunner／Dify 網址與認證確認後，再設定固定 Nginx upstream 和對應前端路徑，驗證換 AI Token、分析與回應格式。這與 EHR 的 SMART Token 是不同流程。

Nginx access log 不記錄 query string，以免 SMART 授權碼寫入一般存取日誌。
