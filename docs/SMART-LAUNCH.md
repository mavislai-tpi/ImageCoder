# SMART Launch 範例與 Pages 展示

ImageCoder 提供 Public client 的 SMART on FHIR EHR Launch 範例。成大可以參考相同流程整合自己的 APP；AI 串接是獨立功能，不是完成 SMART Launch 的必要條件。

## 為什麼能串接 Launch

1. 在 digiRunner 或其他 SMART 授權伺服器註冊 Public client，取得 client_id，設定啟動 URL 和允許的 Redirect URI。
2. Launcher 開啟 ImageCoder 的 /launch/，傳入 iss（FHIR Base URL）、launch（啟動識別值），並在設定的網址帶入 client_id。
3. src/pages/Launch.jsx 透過 fhirclient 的 FHIR.oauth2.authorize() 發起授權。fhirclient 使用啟動參數及 SMART discovery 找到授權端點並管理 OAuth state、PKCE 等流程；APP 不需要硬寫特定廠商的端點。
4. 授權伺服器處理登入、病人／醫療人員情境及同意流程，將授權碼帶回已註冊的 Redirect URI。
5. 首頁 src/pages/Home.jsx 呼叫 FHIR.oauth2.ready()，由 fhirclient 完成授權碼換 token，取得 client 與病人 context。
6. APP 使用 client.patient.read()、client.request() 讀取被授權的 FHIR 資料。

程式中的 EHR scope 是 launch openid fhirUser patient/*.read。實際允許的 scope 與資料範圍由伺服器決定。client_id 是公開識別值；Public client 的 EHR Launch 不使用 client secret。

## GitHub Pages 設定

Repository: https://github.com/mavislai-tpi/ImageCoder

在 repository 的 Settings → Pages → Build and deployment → Source 選 GitHub Actions。推送 main 或從 Actions 手動執行 Deploy ImageCoder to GitHub Pages。workflow 依 Pages 的 base_path 建置，只發布 dist，不發布 Vercel API。

| 用途 | URL |
| --- | --- |
| 展示首頁／OAuth Redirect URI | https://mavislai-tpi.github.io/ImageCoder/ |
| 應用程式啟動 URL | https://mavislai-tpi.github.io/ImageCoder/launch/?client_id=YOUR_CLIENT_ID |
| 缺少 client_id 的提示測試 | https://mavislai-tpi.github.io/ImageCoder/launch/ |
| Dify 教學 | https://mavislai-tpi.github.io/ImageCoder/dify-info.html |

請把 YOUR_CLIENT_ID 換成該環境註冊的 ID。啟動 URL 與 Redirect URI 是兩個不同設定，必須保留上述路徑與尾端斜線。iss 與 launch 由 Launcher 提供。直接打開首頁不會建立 EHR 授權；應從 Launcher 啟動。

## 展示驗收

1. 等 Actions 成功發布，再確認教學頁與圖片／下載檔可存取。
2. 開啟不帶 client_id 的啟動頁，確認出現 Missing client_id 且不發起授權。
3. 在目標伺服器註冊以上 Redirect URI，從 Launcher 啟動，完成授權。
4. 確認 token exchange 成功、網址回到 /ImageCoder/、選定的合成病人資料正常顯示。
5. AI Analysis Settings 選 Mock，按 Analyze with ImageCoder，確認範例結果顯示。此結果是模擬資料，不是呼叫成大 LLM。

GitHub Pages 是 HTTPS 靜態網站。使用者的瀏覽器必須能連到 EHR 的授權與 FHIR／token 端點，伺服器也需允許 Pages origin 的必要 CORS 請求並具備瀏覽器可接受的 HTTPS 憑證。開發環境的成功不代表公開展示網址已通過實測。

## AI 與部署界線

Pages 上先驗證 EHR 與 Mock。Dify／digiRunner 真實 AI 目前仍使用 /api/proxy；Pages 不執行 api/proxy.js，因此真實 AI 尚未提供 Pages 相容連線。成大自己的 APP 或 ImageCoder 對接成大 LLM 的責任範圍，待雙方確認。

Vercel 與本機一般建置保持根路徑 /，原本的 /launch 仍可使用。每個部署環境應註冊自己的 Redirect URI；本次 Pages 發布不會部署或更新 Vercel。
