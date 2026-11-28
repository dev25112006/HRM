import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  PLATFORM_SUBSCRIPTIONS_MAX_PAGE_SIZE,
  PLATFORM_SUBSCRIPTIONS_PAGE_SIZE,
  PlatformSubscriptionsQueryDto,
} from './platform-subscriptions-query.dto';

describe('PlatformSubscriptionsQueryDto', () => {
  it('defaults to the first bounded page', async () => {
    const query = plainToInstance(PlatformSubscriptionsQueryDto, {});
    expect(query.page).toBe(1);
    expect(query.limit).toBe(PLATFORM_SUBSCRIPTIONS_PAGE_SIZE);
    await expect(validate(query)).resolves.toHaveLength(0);
  });

  it('accepts enum and unassigned filters at the maximum page size', async () => {
    const query = plainToInstance(PlatformSubscriptionsQueryDto, { page: '2', limit: String(PLATFORM_SUBSCRIPTIONS_MAX_PAGE_SIZE), status: 'UNASSIGNED' });
    expect(query.page).toBe(2);
    await expect(validate(query)).resolves.toHaveLength(0);
  });

  it('accepts the derived expired status filter', async () => {
    const query = plainToInstance(PlatformSubscriptionsQueryDto, { status: 'EXPIRED' });
    await expect(validate(query)).resolves.toHaveLength(0);
  });

  it.each([
    ['zero page', { page: '0' }],
    ['fractional page', { page: '1.5' }],
    ['negative limit', { limit: '-1' }],
    ['excessive limit', { limit: '101' }],
    ['unknown status', { status: 'NOT_A_STATUS' }],
    ['long search', { search: 'x'.repeat(101) }],
  ])('rejects %s', async (_label, input) => {
    const query = plainToInstance(PlatformSubscriptionsQueryDto, input);
    await expect(validate(query)).resolves.not.toHaveLength(0);
  });
});
