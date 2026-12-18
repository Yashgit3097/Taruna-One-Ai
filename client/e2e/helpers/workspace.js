export async function goToWorkspace(page, workspaceId, subPath = '') {
  const normalized = subPath ? (subPath.startsWith('/') ? subPath : `/${subPath}`) : '';
  await page.goto(`/w/${workspaceId}${normalized}`);
  await page.waitForLoadState('networkidle');
}
