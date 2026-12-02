import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { AccountAccessController } from './account-access.controller';
import { AccountAccessService } from './account-access.service';

@Module({ imports: [NotificationsModule], controllers: [AccountAccessController], providers: [AccountAccessService] })
export class AccountAccessModule {}
