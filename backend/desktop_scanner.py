import subprocess
import csv
import re
from typing import List, Dict, Any

IGNORE_TITLES = {
    "n/a", "window title", "dwm notification window", "nvsvc", "realtekaudioadminbackgroundprocessclass",
    "my favorites setting", "notificationicon", "windows push notifications platform",
    "program manager", "settings", "host process for windows tasks", "system settings"
}

def scan_real_desktop_windows() -> List[Dict[str, Any]]:
    """
    Scans real top-level application windows running on the user's Windows PC
    using Windows tasklist and parses process names and window titles.
    """
    try:
        res = subprocess.run(
            ['tasklist', '/v', '/fo', 'csv'],
            capture_output=True,
            text=True,
            errors='ignore',
            timeout=4.0
        )
        if res.returncode != 0:
            return []

        reader = csv.reader(res.stdout.strip().splitlines())
        rows = list(reader)
        if len(rows) <= 1:
            return []

        detected_apps = []
        seen_titles = set()

        for r in rows[1:]:
            if len(r) < 9:
                continue
            proc_name = r[0].strip()
            window_title = r[8].strip()

            if not window_title or window_title.lower() in IGNORE_TITLES:
                continue

            if window_title in seen_titles:
                continue
            seen_titles.add(window_title)

            # Categorize application
            l_proc = proc_name.lower()
            l_title = window_title.lower()
            doc_type = "Desktop Window"

            if any(k in l_proc for k in ["code", "pycharm", "idea", "sublime", "devenv"]):
                doc_type = "Code Editor"
            elif any(k in l_proc for k in ["chrome", "msedge", "firefox", "brave"]):
                doc_type = "Browser Tab"
            elif any(k in l_proc for k in ["acrobat", "foxit", "pdf"]):
                doc_type = "Research PDF"
            elif any(k in l_proc for k in ["winword", "word", "excel", "powerpnt"]):
                doc_type = "Office Document"
            elif any(k in l_proc for k in ["terminal", "powershell", "cmd", "wt"]):
                doc_type = "Developer Terminal"

            detected_apps.append({
                "process_name": proc_name,
                "window_title": window_title,
                "document_type": doc_type,
                "is_active": 1,
                "content_preview": f"Detected active application on host Windows PC: {proc_name} running '{window_title}'."
            })

        return detected_apps
    except Exception as e:
        print("Desktop scan error:", e)
        return []
