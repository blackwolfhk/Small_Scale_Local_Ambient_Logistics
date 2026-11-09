import os
import subprocess
import sys
import time
from pathlib import Path

import pytest
import requests

Project_Folder = Path(__file__).resolve().parent
print(Project_Folder)

App_url = "http://127.0.0.1:5050"


def server_is_ready() -> bool:
    try:
        with requests.Session() as session:
            session.trust_env = False  #
            res = session.get(App_url, timeout=1)
            res.raise_for_status()
            return True
    except requests.RequestException:
        return False

@pytest.fixture(scope="session")
def launch_app():
    process = None

    try:
        if not server_is_ready():
            app_env = os.environ.copy()
            # NiceGUI must start as a normal server, not in its screen-test mode.
            app_env.pop("PYTEST_CURRENT_TEST", None)
            process = subprocess.Popen(
                [sys.executable, "server/app.py"],
                cwd=Project_Folder,
                env=app_env,
            )

            for _ in range(30):
                if process.poll() is not None:
                    raise RuntimeError(
                        f"web_app.py exited with code {process.returncode}; check its logs"
                    )
                if server_is_ready():
                    break
                time.sleep(1)
            else:
                raise RuntimeError('Could not launch app')

        yield App_url
    finally:
        if process is not None:
            process.terminate()
            try:
                process.wait(timeout=5)
            except subprocess.TimeoutExpired:
                process.kill()
                process.wait()
