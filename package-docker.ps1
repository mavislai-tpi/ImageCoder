$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

function Invoke-Docker {
    param([Parameter(Mandatory = $true)][string[]]$DockerArgs)
    & docker @DockerArgs
    if ($LASTEXITCODE -ne 0) {
        throw "Docker command failed (exit $LASTEXITCODE): docker $($DockerArgs -join ' ')"
    }
}

try {
    Set-Location -LiteralPath $PSScriptRoot
    if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
        throw 'Docker is not installed or is not on PATH.'
    }
    Invoke-Docker -DockerArgs @('info', '--format', '{{.OSType}}')
    $osType = & docker info --format '{{.OSType}}'
    if ($LASTEXITCODE -ne 0 -or $osType.Trim() -ne 'linux') {
        throw 'Start Docker Desktop and select Linux containers before packaging.'
    }
    foreach ($required in @('Dockerfile', 'compose.yaml', 'deploy/nginx.conf', 'deploy/40-imagecoder-config.sh')) {
        if (-not (Test-Path -LiteralPath (Join-Path $PSScriptRoot $required))) {
            throw "Required project file is missing: $required"
        }
    }

    $image = 'imagecoder:local'
    $timestamp = Get-Date -Format 'yyyyMMdd-HHmmss'
    $releaseRoot = Join-Path $PSScriptRoot 'releases'
    $folderName = "ImageCoder_Docker_$timestamp"
    $pendingFolder = Join-Path $releaseRoot "$folderName.building"
    $finalFolder = Join-Path $releaseRoot $folderName
    if ((Test-Path -LiteralPath $pendingFolder) -or (Test-Path -LiteralPath $finalFolder)) {
        throw 'An output folder already exists. Wait one second and run again.'
    }
    [IO.Directory]::CreateDirectory($pendingFolder) | Out-Null

    Write-Host '[1/4] Building ImageCoder Docker image...'
    Invoke-Docker -DockerArgs @('build', '-t', $image, '.')
    Invoke-Docker -DockerArgs @('run', '--rm', $image, 'nginx', '-t')

    Write-Host '[2/4] Preparing deployment Compose...'
    $composePath = Join-Path $PSScriptRoot 'compose.yaml'
    $compose = [IO.File]::ReadAllText($composePath)
    # The recipient loads a ready-made image and does not have source/Dockerfile.
    $buildPattern = '(?m)^    build:\r?\n      context: \.\r?\n'
    if ([regex]::Matches($compose, $buildPattern).Count -ne 1) {
        throw 'Compose build settings changed. Review the packaging script before exporting.'
    }
    $compose = [regex]::Replace($compose, $buildPattern, '')
    $deliveryCompose = Join-Path $pendingFolder 'compose.yaml'
    [IO.File]::WriteAllText($deliveryCompose, $compose, [Text.UTF8Encoding]::new($false))
    Invoke-Docker -DockerArgs @('compose', '-f', $deliveryCompose, 'config', '--quiet')

    Write-Host '[3/4] Exporting imagecoder-local.tar...'
    $tarPath = Join-Path $pendingFolder 'imagecoder-local.tar'
    Invoke-Docker -DockerArgs @('save', '-o', $tarPath, $image)
    $imageMetadata = (& docker image inspect --format '{{.Id}} {{.Os}}/{{.Architecture}}' $image) -join ''
    if ($LASTEXITCODE -ne 0) { throw 'Unable to read exported image metadata.' }
    $sha256 = (Get-FileHash -LiteralPath $tarPath -Algorithm SHA256).Hash

    Write-Host '[4/4] Writing customer instructions...'
    $instructions = @"
ImageCoder Docker 安裝與啟動說明

一、準備環境
請先安裝並啟動 Docker，使用 Linux containers。
將以下三個檔案放在同一個資料夾：
  imagecoder-local.tar
  compose.yaml
  ImageCoder_Docker_Start_Guide.txt

二、載入 ImageCoder
開啟終端機，切換至上述資料夾，執行：
  docker load -i imagecoder-local.tar

三、設定 Client ID
以文字編輯器開啟 compose.yaml，在 environment 填入貴單位 SMART 平台
註冊給 ImageCoder 的 Client ID：

  environment:
    FHIR_CLIENT_ID: "請填入實際ClientID"
    FHIR_SERVER_URL: ""

若 SMART Launcher 已在啟動網址提供 iss，FHIR_SERVER_URL 可維持空白；
否則請填入貴單位的完整 FHIR Base URL。
本版本使用 Public client，不需設定 client_secret。

四、啟動服務
在 compose.yaml 所在資料夾執行：
  docker compose up -d

在同一台電腦的瀏覽器開啟：
  http://localhost:18081/

此步驟用來確認網站可開啟。尚未從 SMART Launcher 完成授權時，
首頁顯示 EHR Connection Required 為預期狀態。

五、設定 SMART Launcher
請在貴單位 SMART 平台登記：
  Client 類型：Public
  啟動方式：EHR Launch
  Launch URL：http://localhost:18081/launch/
  Redirect URI：http://localhost:18081/

請從貴單位的 SMART Launcher 啟動 ImageCoder，並由 Launcher 傳入 iss 與 launch。
完成登入及授權後，確認 ImageCoder 顯示已選取的病人資料。
若啟動 URL 另有 client_id，程式優先使用該值。

以上 localhost 網址適用於瀏覽器與 Docker 在同一台電腦的情境。
若部署在 FHIR BOX 並供其他電腦使用，請由部署人員依院內 IP／網域及 HTTPS
入口調整連線設定，並將 Launch URL、Redirect URI 改為使用者實際可存取的網址。
預設 Compose 僅允許本機存取；正式連線設定需配合院內網路及授權平台確認。

六、確認設定與查看狀態
檢查 Client ID 是否生效：
  http://localhost:18081/config.js
確認 CLIENT_ID 為第三步所填的值。此設定檔是公開設定，請勿填入密碼。

查看服務狀態：
  docker compose ps
查看服務日誌：
  docker compose logs --tail 50 imagecoder

七、更換設定、更新與停止
修改 compose.yaml 的環境設定後執行：
  docker compose up -d

收到新版部署包時，請保留原本的 Client ID 與部署網址設定，
依新版 Compose 欄位調整後，在部署資料夾執行：
  docker load -i imagecoder-local.tar
  docker compose up -d --force-recreate

停止服務：
  docker compose down

八、本版本可測試的功能
本版本為 Public client 的 SMART 串接測試版，AI 分析服務尚未串接。

可測試項目：
  1. 載入 Docker Image、啟動網站及確認服務狀態。
  2. 透過 compose.yaml 設定 Client ID，並由 config.js 確認設定生效。
  3. 從貴單位 SMART Launcher 進行 EHR Launch、登入及授權。
  4. 完成授權後，讀取並顯示已選取的 FHIR 病人基本資料。
  5. 檢視畫面操作及內建標示為 [Mock] 的示範報告。

測試前提與預期結果：
  - 貴單位需提供可連線的 SMART 授權平台與 FHIR 服務，並完成 Public client
    註冊、Redirect URI、所需讀取權限及瀏覽器跨來源存取設定。
  - FHIR 服務需先有可供選取的測試病人；如需醫療人員情境，也需準備對應資料。
    此部署包不包含 HAPI、授權平台或預先匯入的病人與醫療人員資料。
  - 本機已驗證 Public EHR Launch 授權及測試病人基本資料顯示；
    貴單位 FHIR BOX 的網路、授權與資料讀取仍需於部署後實際驗證。
  - 若病人沒有影像報告，畫面顯示 No Imaging Reports 屬預期結果。
    [Mock] 報告為內建示範資料，不代表已從院方 FHIR 取得真實影像報告。


部署包識別資訊（供問題回報核對）
打包時間：$timestamp
Image：$image
Image ID / CPU 架構：$imageMetadata
tar SHA256：$sha256
"@
    [IO.File]::WriteAllText((Join-Path $pendingFolder 'ImageCoder_Docker_Start_Guide.txt'), $instructions, [Text.UTF8Encoding]::new($true))

    # Verify both resolved paths stay inside this project's release directory before moving.
    $releasePrefix = [IO.Path]::GetFullPath($releaseRoot) + [IO.Path]::DirectorySeparatorChar
    foreach ($targetPath in @($pendingFolder, $finalFolder)) {
        if (-not [IO.Path]::GetFullPath($targetPath).StartsWith($releasePrefix, [StringComparison]::OrdinalIgnoreCase)) {
            throw 'Output path is outside the intended releases directory.'
        }
    }
    # Only completed exports receive the final folder name; never overwrite old releases.
    Move-Item -LiteralPath $pendingFolder -Destination $finalFolder
    Write-Host "`nPackage ready: $finalFolder" -ForegroundColor Green
    Write-Host 'Deliver the complete folder (3 files). No Git commit or push was performed.'
} catch {
    Write-Host "`nPackaging failed: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host 'Do not deliver any .building folder. Existing release folders were not overwritten.'
    exit 1
}
