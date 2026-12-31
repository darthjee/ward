import { BadRequestException } from '@nestjs/common';
import { CreditCardDetailsDto } from '../../../src/bank/account-types/dto/credit-card-details.dto.js';
import { DebtDetailsDto } from '../../../src/bank/account-types/dto/debt-details.dto.js';
import { INVESTMENT_KINDS, InvestmentDetailsDto } from '../../../src/bank/account-types/dto/investment-details.dto.js';
import { ProviderExpenseDetailsDto } from '../../../src/bank/account-types/dto/provider-expense-details.dto.js';
import { CreateAccountDto } from '../../../src/bank/accounts/dto/create-account.dto.js';
import { UpdateAccountDto } from '../../../src/bank/accounts/dto/update-account.dto.js';
import { create, isoDay, update } from '../../support/bank/accounts/account-dtos.pipes.js';

describe('nested debt object', () => {
  const FULL_DEBT = {
    interest_rate: '1.99',
    interest_period: 'monthly',
    instalment_amount: '500.00',
    instalment_frequency: 'yearly',
    due_day: 31,
    due_month: 12,
    instalment_count: 1,
  };

  it('transforms debt into a DebtDetailsDto on create and update', async () => {
    const created = await create({ name: 'Loan', type: 'debt', debt: FULL_DEBT });
    const updated = await update({ debt: { due_day: 1 } });

    expect(created.debt).toBeInstanceOf(DebtDetailsDto);
    expect(created.debt).toMatchObject(FULL_DEBT);
    expect(updated.debt).toBeInstanceOf(DebtDetailsDto);
    expect(updated.debt?.instalment_amount).toBeUndefined();
  });

  it.each([
    ['an empty object', {}],
    ['every nullable field cleared', {
      interest_rate: null,
      interest_period: null,
      instalment_amount: null,
      due_day: null,
      due_month: null,
      instalment_count: null,
    }],
    ['a zero rate', { interest_rate: '0' }],
    ['a 100% rate', { interest_rate: '100' }],
    ['a 4-decimal rate', { interest_rate: '99.9999' }],
    ['a 100.0000 rate', { interest_rate: '100.0000' }],
    ['a yearly interest period', { interest_period: 'yearly' }],
    ['due_day 1', { due_day: 1 }],
    ['due_month 1', { due_month: 1 }],
    ['instalment_count at the int column bound', { instalment_count: 2147483647 }],
  ])('accepts %s', async (_label, debt) => {
    await expect(update({ debt })).resolves.toBeInstanceOf(UpdateAccountDto);
    await expect(create({ name: 'a', debt })).resolves.toBeInstanceOf(CreateAccountDto);
  });

  it.each([
    ['null debt', null],
    ['a non-object debt', 'loan'],
    ['an unknown nested key', { color: 'red' }],
    ['an owner key inside debt', { account_id: 1 }],
    ['a numeric rate', { interest_rate: 1.99 }],
    ['a negative rate', { interest_rate: '-1' }],
    ['a rate above 100', { interest_rate: '100.0001' }],
    ['a 5-decimal rate', { interest_rate: '1.00001' }],
    ['a rate with a trailing dot', { interest_rate: '1.' }],
    ['an exponent rate', { interest_rate: '1e2' }],
    ['an unknown interest period', { interest_period: 'weekly' }],
    ['a numeric instalment amount', { instalment_amount: 500 }],
    ['a null instalment frequency', { instalment_frequency: null }],
    ['an unknown instalment frequency', { instalment_frequency: 'daily' }],
    ['due_day 0', { due_day: 0 }],
    ['due_day 32', { due_day: 32 }],
    ['a fractional due_day', { due_day: 1.5 }],
    ['a string due_day', { due_day: '5' }],
    ['due_month 0', { due_month: 0 }],
    ['due_month 13', { due_month: 13 }],
    ['instalment_count 0', { instalment_count: 0 }],
    ['a fractional instalment_count', { instalment_count: 2.5 }],
    ['instalment_count over the int column bound', { instalment_count: 2147483648 }],
  ])('rejects %s with a 400', async (_label, debt) => {
    await expect(update({ debt })).rejects.toThrow(BadRequestException);
    await expect(create({ name: 'a', debt })).rejects.toThrow(BadRequestException);
  });
});

describe('nested investment object', () => {
  const FULL_INVESTMENT = {
    kind: 'fixed_income',
    yield_rate: '12.5',
    yield_period: 'yearly',
    maturity_date: '2030-01-15',
    liquidity_days: 30,
  };

  it('transforms investment into an InvestmentDetailsDto on create and update', async () => {
    const created = await create({ name: 'CDB', type: 'investment', investment: FULL_INVESTMENT });
    const updated = await update({ investment: { liquidity_days: 1 } });

    expect(created.investment).toBeInstanceOf(InvestmentDetailsDto);
    expect(created.investment).toMatchObject(FULL_INVESTMENT);
    expect(updated.investment).toBeInstanceOf(InvestmentDetailsDto);
    expect(updated.investment?.kind).toBeUndefined();
  });

  it('lists the seven kinds', () => {
    expect(INVESTMENT_KINDS).toEqual(['fixed_income', 'fund', 'stocks', 'savings', 'pension', 'crypto', 'other']);
  });

  it.each([
    ['an empty object', {}],
    ['every field cleared', { kind: null, yield_rate: null, yield_period: null, maturity_date: null, liquidity_days: null }],
    ...INVESTMENT_KINDS.map((kind): [string, object] => [`kind ${kind}`, { kind }]),
    ['a zero rate', { yield_rate: '0' }],
    ['a 100% rate', { yield_rate: '100' }],
    ['a 4-decimal rate', { yield_rate: '12.3456' }],
    ['a monthly period', { yield_period: 'monthly' }],
    ['a yearly period', { yield_period: 'yearly' }],
    ['liquidity_days 0', { liquidity_days: 0 }],
    ['liquidity_days at the int column bound', { liquidity_days: 2147483647 }],
    ['a past maturity date', { maturity_date: '2001-01-01' }],
    ['a far-future maturity date', { maturity_date: '2099-12-31' }],
    ['a leap-day maturity date', { maturity_date: '2028-02-29' }],
    ['a maturity date after tomorrow', { maturity_date: isoDay(30) }],
  ])('accepts %s', async (_label, investment) => {
    await expect(update({ investment })).resolves.toBeInstanceOf(UpdateAccountDto);
    await expect(create({ name: 'a', investment })).resolves.toBeInstanceOf(CreateAccountDto);
  });

  it.each([
    ['null investment', null],
    ['a non-object investment', 'cdb'],
    ['an unknown nested key', { color: 'red' }],
    ['an owner key inside investment', { account_id: 1 }],
    ['an unknown kind', { kind: 'bonds' }],
    ['an upper-case kind', { kind: 'FUND' }],
    ['a numeric rate', { yield_rate: 12.5 }],
    ['a negative rate', { yield_rate: '-1' }],
    ['a rate above 100', { yield_rate: '100.0001' }],
    ['a 5-decimal rate', { yield_rate: '1.00001' }],
    ['an unknown yield period', { yield_period: 'daily' }],
    ['a negative liquidity_days', { liquidity_days: -1 }],
    ['a fractional liquidity_days', { liquidity_days: 1.5 }],
    ['a string liquidity_days', { liquidity_days: '1' }],
    ['liquidity_days over the int column bound', { liquidity_days: 2147483648 }],
    ['an impossible maturity date', { maturity_date: '2026-02-30' }],
    ['a malformed maturity date', { maturity_date: '15/01/2030' }],
    ['a maturity datetime', { maturity_date: '2030-01-15T00:00:00Z' }],
    ['a numeric maturity date', { maturity_date: 20300115 }],
  ])('rejects %s with a 400', async (_label, investment) => {
    await expect(update({ investment })).rejects.toThrow(BadRequestException);
    await expect(create({ name: 'a', investment })).rejects.toThrow(BadRequestException);
  });
});

describe('nested provider_expense object', () => {
  const FULL_PROVIDER_EXPENSE = {
    for_accountant: false,
    provider_tax_id: '12.345.678/0001-90',
  };

  it('transforms provider_expense into a ProviderExpenseDetailsDto on create and update', async () => {
    const created = await create({ name: 'Accountant', type: 'provider_expense', provider_expense: FULL_PROVIDER_EXPENSE });
    const updated = await update({ provider_expense: { for_accountant: true } });

    expect(created.provider_expense).toBeInstanceOf(ProviderExpenseDetailsDto);
    expect(created.provider_expense).toMatchObject(FULL_PROVIDER_EXPENSE);
    expect(updated.provider_expense).toBeInstanceOf(ProviderExpenseDetailsDto);
    expect(updated.provider_expense?.provider_tax_id).toBeUndefined();
  });

  it('trims the tax id and blanks it to null', async () => {
    const trimmed = await update({ provider_expense: { provider_tax_id: '  123  ' } });
    const blank = await update({ provider_expense: { provider_tax_id: '   ' } });

    expect(trimmed.provider_expense?.provider_tax_id).toBe('123');
    expect(blank.provider_expense?.provider_tax_id).toBeNull();
  });

  it.each([
    ['an empty object', {}],
    ['the tax id cleared', { provider_tax_id: null }],
    ['for_accountant true', { for_accountant: true }],
    ['for_accountant false', { for_accountant: false }],
    ['a 32-character tax id', { provider_tax_id: 'x'.repeat(32) }],
    ['a 32-code-point tax id with accents', { provider_tax_id: 'é'.repeat(32) }],
  ])('accepts %s', async (_label, provider_expense) => {
    await expect(update({ provider_expense })).resolves.toBeInstanceOf(UpdateAccountDto);
    await expect(create({ name: 'a', provider_expense })).resolves.toBeInstanceOf(CreateAccountDto);
  });

  it.each([
    ['null provider_expense', null],
    ['a non-object provider_expense', 'accountant'],
    ['an unknown nested key', { color: 'red' }],
    ['an owner key inside provider_expense', { account_id: 1 }],
    ['a sent_to_accountant_at key', { sent_to_accountant_at: '2026-01-01T00:00:00Z' }],
    ['a null for_accountant', { for_accountant: null }],
    ['a string for_accountant', { for_accountant: 'true' }],
    ['a numeric for_accountant', { for_accountant: 1 }],
    ['a 33-character tax id', { provider_tax_id: 'x'.repeat(33) }],
    ['a numeric tax id', { provider_tax_id: 12345678 }],
    ['a schedule expected_amount', { expected_amount: '200.00' }],
    ['a schedule charge_frequency', { charge_frequency: 'monthly' }],
    ['a schedule due_day', { due_day: 10 }],
    ['a null schedule due_day', { due_day: null }],
    ['a schedule due_month', { due_month: 3 }],
    ['a schedule bills_from', { bills_from: '2026-01-01' }],
    ['a schedule show_in_calendar', { show_in_calendar: true }],
    ['a schedule paying_account_id', { paying_account_id: 1 }],
  ])('rejects %s with a 400', async (_label, provider_expense) => {
    await expect(update({ provider_expense })).rejects.toThrow(BadRequestException);
    await expect(create({ name: 'a', provider_expense })).rejects.toThrow(BadRequestException);
  });
});

describe('nested credit_card object', () => {
  const FULL_CARD = {
    closing_day: 25,
    due_day: 5,
    bills_from: '2026-01-01',
    show_in_calendar: false,
    paying_account_id: 1,
  };

  it('transforms credit_card into a CreditCardDetailsDto on create and update', async () => {
    const created = await create({ name: 'Card', type: 'credit_card', credit_card: FULL_CARD });
    const updated = await update({ credit_card: { due_day: 1 } });

    expect(created.credit_card).toBeInstanceOf(CreditCardDetailsDto);
    expect(created.credit_card).toMatchObject(FULL_CARD);
    expect(updated.credit_card).toBeInstanceOf(CreditCardDetailsDto);
    expect(updated.credit_card?.closing_day).toBeUndefined();
  });

  it.each([
    ['an empty object', {}],
    ['every nullable field cleared', { closing_day: null, due_day: null, bills_from: null, paying_account_id: null }],
    ['day 1', { closing_day: 1, due_day: 1 }],
    ['day 31', { closing_day: 31, due_day: 31 }],
  ])('accepts %s', async (_label, credit_card) => {
    await expect(update({ credit_card })).resolves.toBeInstanceOf(UpdateAccountDto);
    await expect(create({ name: 'a', credit_card })).resolves.toBeInstanceOf(CreateAccountDto);
  });

  it.each([
    ['null credit_card', null],
    ['a non-object credit_card', 'card'],
    ['an unknown nested key', { color: 'red' }],
    ['an owner key inside credit_card', { account_id: 1 }],
    ['a card number', { card_number: '4111111111111111' }],
    ['closing_day 0', { closing_day: 0 }],
    ['closing_day 32', { closing_day: 32 }],
    ['a fractional closing_day', { closing_day: 1.5 }],
    ['a string closing_day', { closing_day: '5' }],
    ['due_day 0', { due_day: 0 }],
    ['due_day 32', { due_day: 32 }],
    ['an impossible bills_from', { bills_from: '2026-02-30' }],
    ['a null show_in_calendar', { show_in_calendar: null }],
    ['a string show_in_calendar', { show_in_calendar: 'true' }],
    ['a zero paying_account_id', { paying_account_id: 0 }],
  ])('rejects %s with a 400', async (_label, credit_card) => {
    await expect(update({ credit_card })).rejects.toThrow(BadRequestException);
    await expect(create({ name: 'a', credit_card })).rejects.toThrow(BadRequestException);
  });
});
