import type { Page } from 'playwright-core';

/** Keep the input device through confirmation. The last interaction
 * determines which controls the first player gets in the game. */
export async function continueVoyage(page: Page, touch = false) {
  for (const name of ['Continue voyage', 'Resume voyage']) {
    const action = page.getByRole('button', {name, exact:true});
    if (touch) await action.tap();
    else await action.click();
  }
}
