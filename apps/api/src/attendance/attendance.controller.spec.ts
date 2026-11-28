import { ForbiddenException } from '@nestjs/common';
import { AttendanceController } from './attendance.controller';

describe('AttendanceController authorization', () => {
  const service = {
    checkIn: jest.fn(),
    checkOut: jest.fn(),
    findAll: jest.fn(),
    summary: jest.fn(),
  };
  const controller = new AttendanceController(service as any);

  beforeEach(() => jest.clearAllMocks());

  it('allows attendance.manage to use delegated check-in and organization-wide reads', () => {
    const req: any = { user: { sub: 'manager-1', permissions: ['attendance.manage'] } };
    const dto: any = { employeeId: 'employee-2' };
    const query: any = {};

    controller.checkIn(req, dto);
    controller.findAll(req, query);
    controller.summary(req);

    expect(service.checkIn).toHaveBeenCalledWith(req.user, dto, undefined, undefined);
    expect(service.findAll).toHaveBeenCalledWith(req.user, query);
    expect(service.summary).toHaveBeenCalledWith(req.user, undefined);
  });

  it('allows employee action permissions while rejecting unrelated permissions', () => {
    const req: any = { user: { sub: 'employee-1', permissions: ['attendance.checkin'] } };
    controller.checkIn(req, {} as any);
    expect(service.checkIn).toHaveBeenCalledWith(req.user, {}, undefined, undefined);

    expect(() => controller.checkOut(req, {} as any)).toThrow(ForbiddenException);
    expect(() => controller.findAll({ user: { permissions: ['leave.approve'] } } as any, {} as any))
      .toThrow(ForbiddenException);
  });
});
