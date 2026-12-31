#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
deploy_sync.py - 單一真實來源自動同步與清快取發布腳本
工作流程：
  1. 先為 index.html 與 ipmvp/index.html 建立帶時間戳記的 .bak 備份（僅保留最新 5 份）
  2. 執行 verify_web.py 結構檢核門禁，未通過立即中斷發布
  3. 通過後自動更新 <meta name="app-build-version" content="..."> 為精確到秒的時間戳（YYYYMMDD_HHMMSS）
  4. 自動將 ipas-netzero-web 的最新 index.html、ipmvp/index.html 與 scripts/ 鏡像覆蓋至 my-knowledge-base
  5. 自動對兩個儲存庫執行 git add .、git commit -m "chore(sync): auto deploy v<timestamp>" 與 git push
"""

import sys
import os
import shutil
import subprocess
import argparse
import datetime
import re
from pathlib import Path


def resolve_paths(source_arg: str | None, target_arg: str | None) -> tuple[Path, Path]:
    """解析來源儲存庫與目標知識庫路徑（相容 Windows 與 Termux）"""
    # 1. 來源路徑 (ipas-netzero-web)
    if source_arg and Path(source_arg).exists():
        source_root = Path(source_arg).resolve()
    else:
        script_dir = Path(__file__).resolve().parent
        if (script_dir.parent / "index.html").exists():
            source_root = script_dir.parent
        elif Path(r"C:\Users\xiang\ipas-netzero-web").exists():
            source_root = Path(r"C:\Users\xiang\ipas-netzero-web")
        elif Path("/data/data/com.termux/files/home/ipas-netzero-web").exists():
            source_root = Path("/data/data/com.termux/files/home/ipas-netzero-web")
        else:
            source_root = Path.cwd()

    # 2. 目標路徑 (my-knowledge-base)
    if target_arg and Path(target_arg).exists():
        target_root = Path(target_arg).resolve()
    elif os.environ.get("MY_KNOWLEDGE_BASE_PATH") and Path(os.environ["MY_KNOWLEDGE_BASE_PATH"]).exists():
        target_root = Path(os.environ["MY_KNOWLEDGE_BASE_PATH"]).resolve()
    elif Path(r"C:\Users\xiang\my-knowledge-base").exists():
        target_root = Path(r"C:\Users\xiang\my-knowledge-base")
    elif (source_root.parent / "my-knowledge-base").exists():
        target_root = source_root.parent / "my-knowledge-base"
    elif Path("/data/data/com.termux/files/home/my-knowledge-base").exists():
        target_root = Path("/data/data/com.termux/files/home/my-knowledge-base")
    else:
        target_root = source_root.parent / "my-knowledge-base"

    return source_root, target_root


def create_backup(file_path: Path, timestamp: str, max_backups: int = 5) -> Path | None:
    """為目標檔案建立時間戳備份，並輪轉保留最新 max_backups 份"""
    if not file_path.exists():
        return None

    backup_name = f"{file_path.name}.{timestamp}.bak"
    backup_path = file_path.parent / backup_name
    shutil.copy2(file_path, backup_path)
    print(f"  [BACKUP] 已建立備份：{backup_path.name}")

    # 清理舊備份，僅保留最新 max_backups 份
    all_baks = sorted(
        file_path.parent.glob(f"{file_path.name}.*.bak"),
        key=lambda p: (p.stat().st_mtime, p.name)
    )
    if len(all_baks) > max_backups:
        to_remove = all_baks[:-max_backups]
        for old in to_remove:
            try:
                old.unlink()
                print(f"  [ROTATE] 已清理歷史備份：{old.name}")
            except Exception as e:
                print(f"  [WARN] 無法刪除舊備份 {old.name}: {e}")

    return backup_path


def update_build_version(file_path: Path, version_ts: str) -> bool:
    """更新 HTML <head> 中的 app-build-version 標籤"""
    if not file_path.exists():
        return False

    content = file_path.read_text(encoding="utf-8")
    meta_tag_str = f'<meta name="app-build-version" content="{version_ts}">'
    meta_pattern = re.compile(r'<meta\s+name=["\']app-build-version["\'][^>]*>', re.IGNORECASE)

    if meta_pattern.search(content):
        new_content = meta_pattern.sub(meta_tag_str, content)
    else:
        # 若不存在則自動插入至 <head> 後方
        head_match = re.search(r"<head>", content, re.IGNORECASE)
        if head_match:
            pos = head_match.end()
            new_content = content[:pos] + f"\n    {meta_tag_str}" + content[pos:]
        else:
            new_content = meta_tag_str + "\n" + content

    file_path.write_text(new_content, encoding="utf-8")
    print(f"  [VERSION] {file_path.name} 已更新版本戳記：{version_ts}")
    return True


def run_git_sync(repo_path: Path, commit_msg: str, dry_run: bool = False) -> bool:
    """執行 git add, commit 與 push"""
    if not repo_path.exists() or not (repo_path / ".git").exists():
        print(f"  [WARN] {repo_path} 不是 Git 儲存庫，略過 Git 操作")
        return False

    print(f"[*] 執行 Git 鏡像同步：{repo_path.name}")
    if dry_run:
        print(f"  [DRY-RUN] git -C {repo_path} add .")
        print(f"  [DRY-RUN] git -C {repo_path} commit -m \"{commit_msg}\"")
        print(f"  [DRY-RUN] git -C {repo_path} push")
        return True

    try:
        # 1. git add .
        subprocess.run(["git", "-C", str(repo_path), "add", "."], check=True)

        # 2. 檢查是否有變更待提交
        status = subprocess.run(
            ["git", "-C", str(repo_path), "status", "--porcelain"],
            capture_output=True,
            text=True,
            check=True
        )
        if not status.stdout.strip():
            print(f"  [SKIP] {repo_path.name} 無任何檔案異動需要 Commit")
        else:
            subprocess.run(
                ["git", "-C", str(repo_path), "commit", "-m", commit_msg],
                check=True
            )
            print(f"  [COMMIT] 已提交異動：{commit_msg}")

        # 3. git push
        push_res = subprocess.run(
            ["git", "-C", str(repo_path), "push"],
            capture_output=True,
            text=True
        )
        if push_res.returncode == 0:
            print(f"  [PUSH] {repo_path.name} 推送 GitHub 成功！")
        else:
            print(f"  [WARN] {repo_path.name} 推送失敗或需驗證：{push_res.stderr.strip()[:150]}")
            return False

        return True
    except subprocess.CalledProcessError as e:
        print(f"  [ERROR] Git 操作失敗：{e}")
        return False


def main() -> int:
    parser = argparse.ArgumentParser(description="ipas-netzero-web 單一真實來源自動同步發布")
    parser.add_argument("--source", type=str, default=None, help="來源目錄 (ipas-netzero-web)")
    parser.add_argument("--target", type=str, default=None, help="目標目錄 (my-knowledge-base)")
    parser.add_argument("--skip-verify", action="store_true", help="跳過門禁檢核（緊急除錯用）")
    parser.add_argument("--skip-push", action="store_true", help="略過 git push")
    parser.add_argument("--dry-run", action="store_true", help="模擬執行，不實際寫入或提交")
    args = parser.parse_args()

    source_root, target_root = resolve_paths(args.source, args.target)
    print(f"============================================================")
    print(f"[*] 自動同步發布流程啟動")
    print(f"    來源倉庫: {source_root}")
    print(f"    目標倉庫: {target_root}")
    print(f"============================================================")

    now = datetime.datetime.now()
    timestamp = now.strftime("%Y%m%d_%H%M%S")

    # 步驟 1：建立帶時間戳的 .bak 備份（僅保留最新 5 份）
    print("\n[步驟 1/5] 執行關鍵檔案備份（保留最新 5 份）...")
    index_file = source_root / "index.html"
    ipmvp_file = source_root / "ipmvp" / "index.html"

    if not args.dry_run:
        create_backup(index_file, timestamp)
        create_backup(ipmvp_file, timestamp)
    else:
        print("  [DRY-RUN] 模擬建立備份檔中...")

    # 步驟 2：執行 verify_web.py 結構門禁檢核
    print("\n[步驟 2/5] 執行 verify_web.py 結構門禁檢核...")
    verify_script = source_root / "scripts" / "verify_web.py"
    if not args.skip_verify:
        if not verify_script.exists():
            print(f"[FAIL] 門禁檢核腳本不存在：{verify_script}")
            return 1

        run_verify = subprocess.run([sys.executable, str(verify_script), "--root", str(source_root)])
        if run_verify.returncode != 0:
            print("\n[ABORTED] verify_web.py 門禁檢核未通過，發布已終止！")
            return 1
        print("  [OK] verify_web.py 檢核通過")
    else:
        print("  [SKIP] 使用者指定 --skip-verify 略過門禁檢核")

    # 步驟 3：更新版本時間戳記
    print("\n[步驟 3/5] 更新 app-build-version 快取時間戳記...")
    if not args.dry_run:
        update_build_version(index_file, timestamp)
        update_build_version(ipmvp_file, timestamp)
    else:
        print(f"  [DRY-RUN] 模擬更新版本時間戳記為: {timestamp}")

    # 步驟 4：鏡像覆蓋至 my-knowledge-base
    print("\n[步驟 4/5] 鏡像同步至 my-knowledge-base...")
    if not target_root.exists():
        print(f"[ERROR] 目標目錄不存在：{target_root}")
        return 1

    if not args.dry_run:
        # 4.1 鏡像 index.html
        target_index = target_root / "index.html"
        shutil.copy2(index_file, target_index)
        print(f"  [SYNC] 覆蓋至 {target_index}")

        # 若 target 下存在 docs/ipas-netzero-web，也同步更新一份
        target_docs_web = target_root / "docs" / "ipas-netzero-web"
        if target_docs_web.exists():
            shutil.copy2(index_file, target_docs_web / "index.html")
            print(f"  [SYNC] 同步至 {target_docs_web / 'index.html'}")

        # 4.2 鏡像 ipmvp/index.html
        target_ipmvp_dir = target_root / "ipmvp"
        target_ipmvp_dir.mkdir(parents=True, exist_ok=True)
        shutil.copy2(ipmvp_file, target_ipmvp_dir / "index.html")
        print(f"  [SYNC] 覆蓋至 {target_ipmvp_dir / 'index.html'}")

        # 4.3 鏡像 scripts/ 目錄內容
        source_scripts = source_root / "scripts"
        target_scripts = target_root / "scripts"
        target_scripts.mkdir(parents=True, exist_ok=True)
        for s_file in source_scripts.glob("*"):
            if s_file.is_file():
                shutil.copy2(s_file, target_scripts / s_file.name)
        print(f"  [SYNC] 鏡像複製 scripts/ 內容至 {target_scripts}")
    else:
        print(f"  [DRY-RUN] 模擬複製 index.html、ipmvp/index.html、scripts/ 至 {target_root}")

    # 步驟 5：雙庫 Git 提交與推送
    print("\n[步驟 5/5] 執行雙庫 Git 提交與推送...")
    commit_msg = f"chore(sync): auto deploy v{timestamp}"
    
    if args.skip_push:
        print("  [SKIP] 使用者指定 --skip-push 略過推送到遠端")
    else:
        run_git_sync(source_root, commit_msg, dry_run=args.dry_run)
        run_git_sync(target_root, commit_msg, dry_run=args.dry_run)

    print("\n============================================================")
    print(f"[SUCCESS] 自動同步與發布流程完成！版本: v{timestamp}")
    print(f"============================================================")
    return 0


if __name__ == "__main__":
    sys.exit(main())
