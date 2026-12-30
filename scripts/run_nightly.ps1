$Repo = "$env:USERPROFILE\ipas-netzero-web"
$Sched = Join-Path $Repo "data\exports\BATCH_SCHEDULE.json"
$Log = Join-Path $Repo ("logs\nightly_" + (Get-Date -Format "yyyyMMdd_HHmm") + ".log")
$MaxRounds = 45         # 預設涵蓋全量待補批次
$CooldownSec = 3600     # 偵測到額度冷卻時休眠秒數（預設 60 分鐘）
$MaxFails = 3           # 連續失敗幾次後自動熔斷停機
$Round = 0
$Fails = 0

function Write-Log($Msg) {
    $Line = "[{0}] {1}" -f (Get-Date -Format "HH:mm:ss"), $Msg
    $Line | Tee-Object -FilePath $Log -Append
}

function Get-NextPending {
    if (-not (Test-Path $Sched)) { return "" }
    $Raw = Get-Content $Sched -Raw -Encoding UTF8 | ConvertFrom-Json
    $List = if ($Raw -is [System.Array]) { $Raw } else { $Raw.batches }
    $Next = $List | Where-Object { $_.status -eq "pending" } | Select-Object -First 1
    if ($Next) { return $Next.batchId } else { return "" }
}

Write-Log "啟動 Windows 無人值守排程，LOG=$Log"

if (-not (Test-Path $Sched)) {
    Write-Log "找不到 $Sched，請先建立 BATCH_SCHEDULE.json 再啟動"
    exit 1
}

# 行前自動備份 data\
$Backup = Join-Path $Repo ("data_backup_" + (Get-Date -Format "yyyyMMdd_HHmm"))
Copy-Item -Path (Join-Path $Repo "data") -Destination $Backup -Recurse -Force
Write-Log "已建立行前備份：$Backup"

while ($Round -lt $MaxRounds) {
    $Bid = Get-NextPending
    if ([string]::IsNullOrWhiteSpace($Bid)) {
        Write-Log "全部批次已完成 (ALL_DONE)！"
        break
    }

    Write-Log ("開始執行批次：{0} (第 {1}/{2} 輪)" -f $Bid, ($Round + 1), $MaxRounds)

    $Prompt = "請只讀取 ipas-netzero-web/data/exports/BATCH_SCHEDULE.json，僅執行 batchId=$Bid 這 1 批（全程不 commit、不 push、嚴禁詢問確認）。呼叫 exam-generator 增量寫入對應 data/mXX.js（不覆蓋舊題）、更新 data/manifest.js、匯出對應 CSV、將該批標記 done。鐵律：全形數學符號（＋、－、×、÷、＝）；無重複 id 與題幹；無連續 5 題同答案；複選正解 >= 2 項；計算題逐題重算驗證；去重只比對 id 與題幹關鍵字，禁止印出整份舊題庫。完成後僅輸出一行 BATCH_OK:$Bid。"

    $OutTmp = [System.IO.Path]::GetTempFileName()
    try {
        & agy -p $Prompt --add-dir $Repo --mode auto --dangerously-skip-permissions --print-timeout 600s --effort medium *>&1 | Out-File -FilePath $OutTmp -Encoding UTF8
        $Rc = $LASTEXITCODE
    } catch {
        $Rc = 1
        $_.Exception.Message | Out-File -FilePath $OutTmp -Encoding UTF8 -Append
    }

    $OutputText = Get-Content $OutTmp -Raw -Encoding UTF8
    $OutputText | Add-Content -Path $Log -Encoding UTF8

    # 1. 偵測額度/限流 → 休眠後重試同一批
    if ($OutputText -match "(?i)quota|rate.?limit|resource.?exhausted|429|cooldown|limit reached") {
        Write-Log "偵測到額度或限流，休眠 $([int]($CooldownSec / 60)) 分鐘後重試 $Bid"
        Remove-Item $OutTmp -Force -ErrorAction SilentlyContinue
        Start-Sleep -Seconds $CooldownSec
        continue
    }
    Remove-Item $OutTmp -Force -ErrorAction SilentlyContinue

    # 2. 驗證回傳碼 + 進度檔已前進 + JS 語法檢查
    $AfterBid = Get-NextPending
    $SyntaxOk = $true
    & node --check (Join-Path $Repo "data\manifest.js") *>> $Log
    if ($LASTEXITCODE -ne 0) { $SyntaxOk = $false }
    Get-ChildItem -Path (Join-Path $Repo "data") -Filter "m*.js" | ForEach-Object {
        & node --check $_.FullName *>> $Log
        if ($LASTEXITCODE -ne 0) { $SyntaxOk = $false }
    }

    if ($Rc -eq 0 -and ($AfterBid -ne $Bid) -and $SyntaxOk) {
        Write-Log "批次 $Bid 成功並通過語法檢查"
        $Round++
        $Fails = 0
        Start-Sleep -Seconds 15
    } else {
        $Fails++
        Write-Log "批次 $Bid 異常 (RC=$Rc, 連續失敗=$Fails/$MaxFails)"
        if ($Fails -ge $MaxFails) {
            Write-Log "觸發熔斷保護，停止排程以保護檔案"
            break
        }
        Start-Sleep -Seconds 60
    }
}
Write-Log "排程腳本結束"
