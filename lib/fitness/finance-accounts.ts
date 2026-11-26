import type {FinanceState} from './finance';

type Account = FinanceState['accounts'][number];
export const includesSpending = (a: Account) => a.includeInSpendingBalance ?? a.kind !== 'Savings';
export function accountSummary(accounts: Account[], balances: Record<string,number>) {
  return accounts.reduce((sum,a)=>({
    assets:sum.assets+(balances[a.id]??0),
    spending:sum.spending+(includesSpending(a)?balances[a.id]??0:0),
  }),{assets:0,spending:0});
}
export function upsertAccount(f: FinanceState, account: Account, editId: string): FinanceState {
  if(editId && !f.accounts.some(a=>a.id===editId)) throw Error('Account no longer exists. Reload and try again.');
  return {...f,accounts:editId?f.accounts.map(a=>a.id===editId?{...account,id:editId}:a):[...f.accounts,account]};
}
