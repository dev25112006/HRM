import "reflect-metadata";
import { plainToInstance } from "class-transformer";
import { validate } from "class-validator";
import {
  PLATFORM_ORGANIZATIONS_MAX_PAGE_SIZE,
  PLATFORM_ORGANIZATIONS_PAGE_SIZE,
  PlatformOrganizationsQueryDto,
} from "./platform-organizations-query.dto";

describe("PlatformOrganizationsQueryDto", () => {
  it("defaults page and limit when omitted", async () => {
    const query = plainToInstance(PlatformOrganizationsQueryDto, {});

    expect(query.page).toBe(1);
    expect(query.limit).toBe(PLATFORM_ORGANIZATIONS_PAGE_SIZE);
    await expect(validate(query)).resolves.toHaveLength(0);
  });

  it("accepts a valid maximum page size and supported filters", async () => {
    const query = plainToInstance(PlatformOrganizationsQueryDto, {
      page: "3",
      limit: String(PLATFORM_ORGANIZATIONS_MAX_PAGE_SIZE),
      search: "Acme",
      status: "ACTIVE",
    });

    expect(query.page).toBe(3);
    expect(query.limit).toBe(PLATFORM_ORGANIZATIONS_MAX_PAGE_SIZE);
    await expect(validate(query)).resolves.toHaveLength(0);
  });

  it.each([
    ["page zero", { page: "0" }],
    ["fractional page", { page: "1.5" }],
    ["page above the bound", { page: "10001" }],
    ["negative limit", { limit: "-1" }],
    ["fractional limit", { limit: "2.5" }],
    ["limit above the maximum", { limit: "101" }],
    ["unsupported status", { status: "UNKNOWN" }],
    ["search longer than 100 characters", { search: "x".repeat(101) }],
  ])("rejects %s", async (_label, input) => {
    const query = plainToInstance(PlatformOrganizationsQueryDto, input);

    await expect(validate(query)).resolves.not.toHaveLength(0);
  });
});
