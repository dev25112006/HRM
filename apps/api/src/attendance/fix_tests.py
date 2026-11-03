import os

path = r'C:\Users\akash\OneDrive\Desktop\HRM software\apps\api\src\attendance\attendance.service.spec.ts'
with open(path, 'r', encoding='utf-8') as f:
    content = f.read()

# Fix test 1 - add jest.setSystemTime
old_test1 = """it('marks on-time check-in as present when within grace period', async () => {
    prisma.employeeShiftAssignment.findFirst.mockResolvedValue({
      shift: { ...shift, startTime: '09:00', gracePeriodMinutes: 15 },
    });
    await service.checkIn(user, { employeeId: 'emp-1' } as any);
    expect(prisma.attendanceRecord.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'PRESENT', lateMinutes: 0 }),
      })
    );
  })"""

new_test1 = """it('marks on-time check-in as present when within grace period', async () => {
    jest.setSystemTime(new Date('2024-01-01T09:10:00.000Z'));
    prisma.employeeShiftAssignment.findFirst.mockResolvedValue({
      shift: { ...shift, startTime: '09:00', gracePeriodMinutes: 15 },
    });
    await service.checkIn(user, { employeeId: 'emp-1' } as any);
    expect(prisma.attendanceRecord.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'PRESENT', lateMinutes: 0 }),
      })
    );
    jest.useRealTimers();
  })"""

if old_test1 in content:
    content = content.replace(old_test1, new_test1)
    print('Test 1 replaced successfully')
else:
    print('Test 1 NOT found - searching for partial match')
    if 'marks on-time check-in as present when within grace period' in content:
        print('Found the test title in content')

with open(path, 'w', encoding='utf-8') as f:
    f.write(content)
print('Done')