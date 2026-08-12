import { expect, test } from "@playwright/test"
import { mockOpenCodeServer } from "../utils/mock-server"

const directory = "C:/OpenCode/KanbanProject"
const projectID = "proj_kanban"
const busySessionID = "ses_kanban_busy"
const retrySessionID = "ses_kanban_retry"

test.use({ viewport: { width: 1440, height: 900 } })

test.beforeEach(async ({ page }) => {
  const updated = Date.now()
  await mockOpenCodeServer(page, {
    protocol: "v2",
    directory,
    project: {
      id: projectID,
      worktree: directory,
      vcs: "git",
      name: "Kanban Project",
      time: { created: updated, updated },
      sandboxes: [],
    },
    provider: {
      all: [],
      connected: [],
      default: null,
    },
    sessions: [
      {
        id: busySessionID,
        projectID,
        directory,
        title: "Implement Kanban",
        time: { created: updated, updated },
      },
      {
        id: retrySessionID,
        projectID,
        directory,
        title: "Retry sync",
        time: { created: updated - 1_000, updated: updated - 1_000 },
      },
    ],
    sessionStatus: {
      [busySessionID]: { type: "busy" },
      [retrySessionID]: { type: "retry", attempt: 1, message: "retrying", next: updated + 10_000 },
    },
    pageMessages: () => ({ items: [] }),
  })
  await page.addInitScript(() => {
    localStorage.setItem("settings.v3", JSON.stringify({ general: { newLayoutDesigns: true } }))
  })
})

test("moves, persists, configures, and opens Kanban sessions", async ({ page }) => {
  await page.goto("/kanban")

  await expect(page.getByRole("heading", { name: "Kanban", exact: true })).toBeVisible()
  await expect(page.getByRole("button", { name: "Kanban", exact: true })).toHaveAttribute("aria-pressed", "true")
  await expect(page.getByRole("group", { name: "Column Doing, swimlane Kanban Project" })).toBeVisible()
  const busyCard = page.locator(`[data-session-id="${busySessionID}"]`)
  const retryCard = page.locator(`[data-session-id="${retrySessionID}"]`)
  await expect(busyCard).toContainText("Implement Kanban")
  await expect(retryCard).toContainText("Retry sync")
  const screenshotDir = process.env.KANBAN_SCREENSHOT_DIR
  if (screenshotDir) {
    await page.getByRole("button", { name: "Toggle debug tools" }).click()
    await page.getByRole("button", { name: "Dismiss Tabs information" }).click()
    await page.screenshot({ path: `${screenshotDir}/kanban-board-desktop.png`, fullPage: true })
    await page.setViewportSize({ width: 390, height: 844 })
    await page.screenshot({ path: `${screenshotDir}/kanban-board-mobile.png`, fullPage: true })
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.emulateMedia({ colorScheme: "dark" })
    await expect(page.locator("html")).toHaveAttribute("data-color-scheme", "dark")
    await page.screenshot({ path: `${screenshotDir}/kanban-board-dark.png`, fullPage: true })
    await page.emulateMedia({ colorScheme: "light" })
    await expect(page.locator("html")).toHaveAttribute("data-color-scheme", "light")
  }

  const retryCell = page.locator('[data-column-id="column:retry"][data-swimlane-title="Kanban Project"]')
  const transfer = await page.evaluateHandle(() => new DataTransfer())
  await busyCard.dispatchEvent("dragstart", { dataTransfer: transfer })
  await retryCell.dispatchEvent("dragenter", { dataTransfer: transfer })
  await retryCell.dispatchEvent("dragover", { dataTransfer: transfer })
  await retryCell.dispatchEvent("drop", { dataTransfer: transfer })
  await busyCard.dispatchEvent("dragend", { dataTransfer: transfer })
  await expect(retryCell.locator(`[data-session-id="${busySessionID}"]`)).toContainText(
    "column override until status change",
  )

  await page.getByRole("button", { name: "Configure Kanban" }).click()
  await expect(page.getByRole("dialog")).toBeVisible()
  if (screenshotDir) await page.screenshot({ path: `${screenshotDir}/kanban-config-desktop.png`, fullPage: true })
  await page.getByRole("button", { name: "Add swimlane" }).click()
  await page.getByRole("textbox", { name: "Swimlane name" }).nth(1).fill("Review")
  await page.getByRole("button", { name: "Save" }).click()

  const movedCard = retryCell.locator(`[data-session-id="${busySessionID}"]`)
  await movedCard.getByLabel("Move session").click()
  await movedCard.getByLabel("Swimlane").selectOption({ label: "Review" })
  const reviewCell = page.locator('[data-column-id="column:retry"][data-swimlane-title="Review"]')
  await expect(reviewCell.locator(`[data-session-id="${busySessionID}"]`)).toContainText("persistent swimlane override")

  await page.route("**/session/status", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        [busySessionID]: { type: "idle" },
        [retrySessionID]: { type: "retry", attempt: 2, message: "retrying", next: Date.now() + 10_000 },
      }),
    }),
  )
  await page.reload()
  const automaticColumnCell = page.locator('[data-column-id="column:done"][data-swimlane-title="Review"]')
  const persistedCard = automaticColumnCell.locator(`[data-session-id="${busySessionID}"]`)
  await expect(persistedCard).toContainText("Implement Kanban")
  await expect(persistedCard).not.toContainText("column override until status change")
  await expect(persistedCard).toContainText("persistent swimlane override")

  await persistedCard.getByLabel("Move session").click()
  await expect(persistedCard.getByLabel("Column")).toHaveValue("auto")
  await persistedCard.getByLabel("Swimlane").selectOption({ label: "Automatic" })
  const automaticCell = page.locator('[data-column-id="column:done"][data-swimlane-title="Kanban Project"]')
  const automaticCard = automaticCell.locator(`[data-session-id="${busySessionID}"]`)
  await expect(automaticCard).not.toContainText("persistent swimlane override")
  await expect(automaticCard.getByLabel("Swimlane")).toHaveValue("auto")

  await automaticCard.click()
  await expect(page).toHaveURL(new RegExp(`/server/.+/session/${busySessionID}$`))
})
