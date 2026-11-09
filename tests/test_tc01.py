from time import sleep
from playwright.sync_api import Page


class Test_TC01():

    def test_tc01(self,page:Page, launch_app):
        page.goto(launch_app)
        sleep(20)
        pass
