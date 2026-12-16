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

未設定 CLIENT_ID 時，http://localhost:18081/launch/ 應顯示 Missing client_id；教學在 http://localhost:18081/dify-info.html 。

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

## 容器啟動時注入環境設定

第一次採用此功能時需要重新 build Image、重新匯出 tar。後續只換公開設定不需要重新 build。

在 compose.yaml 的 environment 填入目標環境的值：

~~~yaml
environment:
  FHIR_CLIENT_ID: "YOUR_REGISTERED_PUBLIC_CLIENT_ID"
  FHIR_SERVER_URL: "https://fhir.example.org/r4"
~~~

兩個預設值是空字串，不是實際院方設定。FHIR_SERVER_URL 是瀏覽器能連到的 FHIR Base URL，不是登入網址，也不是僅容器能解析的服務名稱。

Nginx 官方 entrypoint 在啟動時執行 deploy/40-imagecoder-config.sh，使用 jq 將這兩個字串安全序列化到 /usr/share/nginx/html/config.js。這支自訂腳本掛在 /docker-entrypoint.d/，保留官方啟動流程。config.js 使用 no-store，避免拿到前一個部署的設定。

Launch.jsx 優先讀 URL 的 client_id、iss（或 fhirServiceUrl），沒有值時讀 window.APP_CONFIG。EHR Launch 的 launch 仍由 Launcher 提供；環境設定不會生成病人 context、Token 或取代授權。直接開首頁也不會自動登入。

沒有 launch 參數時走現有 standalone 分支；此分支端對端尚未驗證，設定 FHIR_SERVER_URL 不保證自動取得病人 context。

不支援注入 CLIENT_SECRET。此 APP 使用 Public SMART client，config.js 可公開下載，不能存放保密密碼。AI API 的 client credentials 是另一組設定。

### 驗證與更換設定

~~~sh
docker compose up -d --build
docker compose exec -T imagecoder cat /usr/share/nginx/html/config.js
~~~

瀏覽器開啟 http://localhost:18081/config.js ，確認 CLIENT_ID 與 FHIR_SERVER_URL 符合設定。/launch/ 應能讀取預設 ID；EHR 模式請從 Launcher 啟動並驗證授權，不要把顯示設定成功當成 EHR 已連線。

只改 environment 後執行：

~~~sh
docker compose up -d --no-build
~~~

Compose 會依環境設定變更重建容器並產生新 config.js。只執行 docker compose restart 不會載入改過的 Compose 環境變數。需要強制重建容器時可加 --force-recreate。

使用 docker run 時，以 -e FHIR_CLIENT_ID=YOUR_ID -e FHIR_SERVER_URL=https://fhir.example.org/r4 傳入同樣設定。

Pages、Vercel 與本機非 Docker 執行時，public/config.js 保持空物件，沿用 URL 提供啟動參數。所有靜態入口使用建置的 BASE_URL 載入同一份 config.js。

## Windows 一鍵交付打包

啟動 Docker Desktop 後，雙擊專案根目錄的 package-docker.bat。腳本自動建置、檢查 Nginx 設定、匯出 Image，並在 releases/ImageCoder_Docker_YYYYMMDD-HHmmss/ 產生 imagecoder-local.tar、交付版 compose.yaml 與 ImageCoder_Docker_Start_Guide.txt。

交付版 Compose 不含 build 區塊，接收端 docker load 後可直接 docker compose up -d，不需要原始碼。原始碼目錄的 Compose 仍保留 build 供開發。交付包保留 Client ID 設定欄位；請部署人員確認實際值。

只有成功完成的資料夾可以交付；.building 表示未完成。每次建立新的時間戳資料夾，不覆蓋既有交付包。releases 已加入 Git 忽略規則。打包腳本不會 commit、push 或啟動客戶服務。
