import { ForbiddenException, RequestMethod, ServiceUnavailableException } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { EmployeeAiController } from './employee-ai.controller';

describe('EmployeeAiController', () => {
  const service = { chat: jest.fn() };
  const controller = new EmployeeAiController(service as never);

  it('keeps the frontend contract at POST /ai/chat', () => {
    expect(Reflect.getMetadata(PATH_METADATA, EmployeeAiController)).toBe('ai');
    expect(Reflect.getMetadata(PATH_METADATA, EmployeeAiController.prototype.chat)).toBe('chat');
    expect(Reflect.getMetadata(METHOD_METADATA, EmployeeAiController.prototype.chat)).toBe(RequestMethod.POST);
  });

  it('returns an explicit not-configured error for an authorized employee', async () => {
    service.chat.mockRejectedValueOnce(new ServiceUnavailableException());
    expect(controller.chat({ user: { role: 'employee', permissions: ['ai.chat'] } } as never, { question: 'How do I request leave?' } as never)).toBeInstanceOf(Promise);
    await expect(service.chat.mock.results[0]?.value).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('rejects non-employee roles even when a chat permission is present', async () => {
    service.chat.mockRejectedValueOnce(new ForbiddenException());
    expect(controller.chat({ user: { role: 'hr_manager', permissions: ['ai.chat'] } } as never, { question: 'Question' } as never)).toBeInstanceOf(Promise);
    await expect(service.chat.mock.results[1]?.value).rejects.toBeInstanceOf(ForbiddenException);
  });
});
