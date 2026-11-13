import re
from uuid import uuid4

from playwright.sync_api import Page, expect


class Test_TC01:
    def test_tc01(self, page: Page, launch_app):
        """TC-0001: Successful login with a valid administrator account."""
        # Given: Open the login page in English with a valid admin account.
        viewport = {"width": 1280, "height": 720}
        page.set_viewport_size(viewport)
        page.goto(launch_app)
        expect(page.locator("#login-form")).to_be_visible()
        page.locator(".lang-select").select_option("en")
        expect(page.locator("html")).to_have_attribute("lang", "en")

        # When: Enter the administrator credentials and click Log in.
        page.get_by_label("Username", exact=True).fill("admin")
        page.get_by_label("Password", exact=True).fill("demo123")
        page.get_by_role("button", name="Log in", exact=True).click()

        # Then 1: The browser navigates to the dashboard URL.
        expect(page).to_have_url(f"{launch_app.rstrip('/')}/dashboard")

        # Then 2: The administrator dashboard displays Operations desk.
        expect(
            page.get_by_role("heading", name="Operations desk", exact=True, level=1)
        ).to_be_visible()

        # Then 3: Admin Staff appears in the top-right account controls.
        account_controls = page.get_by_role("banner").locator(".who")
        display_name = account_controls.get_by_text("Admin Staff", exact=True)
        expect(display_name).to_be_visible()
        name_box = display_name.bounding_box()
        assert name_box is not None
        assert name_box["x"] >= viewport["width"] / 2
        assert name_box["y"] + name_box["height"] <= viewport["height"] / 4

        # Then 4: The Admin badge is immediately to the right of Admin Staff.
        role_badge = account_controls.locator(
            'span:has-text("Admin Staff") + span[data-role-label="admin"]'
        )
        expect(role_badge).to_have_text("Admin")
        expect(role_badge).to_be_visible()

        # Then 5: Log out is visible and enabled.
        logout_button = account_controls.get_by_role("button", name="Log out", exact=True)
        expect(logout_button).to_be_visible()
        expect(logout_button).to_be_enabled()
