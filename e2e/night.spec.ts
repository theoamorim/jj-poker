import { expect, test } from '@playwright/test'

test('uma noite completa, do cadastro ao acerto, persiste após recarregar', async ({ page }) => {
  page.on('dialog', (d) => void d.accept())
  await page.addInitScript(() => {
    ;(window as unknown as { shared: string[] }).shared = []
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: async ({ text }: { text: string }) => {
        ;(window as unknown as { shared: string[] }).shared.push(text)
      },
    })
  })

  await page.goto('./')
  await page.getByRole('button', { name: 'Jogadores' }).click()
  for (const name of ['Ana', 'Beto', 'Caio', 'Dani']) {
    await page.getByLabel('Nome', { exact: true }).fill(name)
    await page.getByRole('button', { name: 'Adicionar' }).click()
    await expect(page.getByText(name, { exact: true })).toBeVisible()
  }
  await page.getByRole('button', { name: 'Voltar' }).click()

  await page.getByRole('button', { name: 'Nova noite' }).click()
  for (const name of ['Ana', 'Beto', 'Caio']) {
    await page.getByRole('region', { name: 'Jogadores' }).getByRole('checkbox', { name }).check()
  }
  await page.getByRole('region', { name: 'Dealer' }).getByRole('checkbox', { name: 'Dani' }).check()
  await page.getByRole('button', { name: 'Criar noite' }).click()

  // Mesa: 3 buy-ins de 50 + 1 rebuy de 50 = 200
  await page.getByRole('button', { name: '+ Rebuy Ana' }).click()
  await expect(page.getByLabel('Total na mesa')).toHaveText(/200,00/)

  // Showdown: Beto ganha 20 de Ana
  await page.getByRole('tab', { name: 'Showdown' }).click()
  await page.getByRole('button', { name: 'Nova mão' }).click()
  await page.getByLabel('Vencedor').selectOption({ label: 'Beto' })
  await page.getByRole('region', { name: 'Nova mão' }).getByRole('checkbox', { name: 'Ana' }).check()
  await page.getByLabel('Valor de Ana').fill('20')
  await page.getByRole('button', { name: 'Salvar mão' }).click()
  await expect(page.getByText(/Beto ganhou/)).toBeVisible()

  // Fichas: 20 + 100 + 50 + 30 = 200
  await page.getByRole('tab', { name: 'Fichas' }).click()
  await page.getByLabel('Ana', { exact: true }).fill('20')
  await page.getByLabel('Beto', { exact: true }).fill('100')
  await page.getByLabel('Caio', { exact: true }).fill('50')
  await page.getByLabel('Dealer', { exact: true }).fill('30')
  await expect(page.getByLabel('Diferença')).toHaveText(/0,00/)

  // Acerto
  await page.getByRole('tab', { name: 'Acerto' }).click()
  await page.getByRole('button', { name: 'Encerrar noite' }).click()
  await expect(page.getByRole('button', { name: 'Encerrar noite' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Compartilhar' }).click()
  const text = await page.evaluate(() => (window as unknown as { shared: string[] }).shared[0])
  expect(text).toContain('Acerto:')
  expect(text).toContain('→')

  // Persistência
  await page.reload()
  await page.getByRole('button', { name: 'Voltar' }).click()
  await page.getByRole('button', { name: 'Histórico' }).click()
  await expect(page.getByText('Total na mesa: R$ 200,00')).toBeVisible()
})
