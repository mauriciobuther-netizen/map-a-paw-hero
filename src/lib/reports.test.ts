import { describe, expect, it, vi } from 'vitest';
vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));
import { rowToPetCase, type ReportRow } from './reports';
const row = { id: 'report', species: 'dog', status: 'active', urgency: 'medium', behavior_tags: [], latitude: -5, longitude: -42, title: 'Caso', description: 'Descrição', main_image_url: 'photo', reported_at: '2026-12-31', apparent_condition: null } as ReportRow;
describe('status dos casos no mapa', () => {
  it('exibe um caso resolvido como resgatado mesmo quando tinha urgência alta', () => {
    expect(rowToPetCase({ ...row, status: 'resolved', urgency: 'high' }).status).toBe('rescued');
  });
  it('exibe animais feridos no filtro Feridos', () => {
    expect(rowToPetCase({ ...row, behavior_tags: ['injured'] }).status).toBe('injured');
  });
  it('reconhece a opção Ferido gravada pelo formulário em português', () => {
    expect(rowToPetCase({ ...row, behavior_tags: ['Ferido'] }).status).toBe('injured');
  });
  it('reconhece ferimentos descritos na condição aparente', () => {
    expect(rowToPetCase({ ...row, apparent_condition: 'Animal ferido' }).status).toBe('injured');
  });
  it('mantém a urgência dos demais animais', () => {
    expect(rowToPetCase({ ...row, urgency: 'critical' }).status).toBe('urgent');
  });
});
