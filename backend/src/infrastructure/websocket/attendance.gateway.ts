// ============================================================================
// WebSocket Gateway — Real-time attendance and dashboard updates
// ============================================================================

import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { Logger } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { WS_EVENTS } from '../../common/constants';

@WebSocketGateway({
  cors: { origin: '*' },
  namespace: '/ws',
})
export class AttendanceGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  private readonly logger = new Logger(AttendanceGateway.name);
  private connectedClients = new Map<string, Socket>();

  @WebSocketServer()
  server: Server;

  handleConnection(client: Socket) {
    this.logger.log(`Client connected: ${client.id}`);
    this.connectedClients.set(client.id, client);
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`Client disconnected: ${client.id}`);
    this.connectedClients.delete(client.id);
  }

  /**
   * Subscribe to attendance updates (e.g., join a department room).
   */
  @SubscribeMessage('subscribe:department')
  handleSubscribe(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { departmentId: string },
  ) {
    client.join(`department:${data.departmentId}`);
    return { event: 'subscribed', data: { room: data.departmentId } };
  }

  /**
   * Broadcast attendance update to all connected clients.
   */
  broadcastAttendanceUpdate(data: any) {
    this.server.emit(WS_EVENTS.ATTENDANCE_UPDATE, data);
  }

  /**
   * Broadcast to a specific department room.
   */
  broadcastToDepartment(departmentId: string, event: string, data: any) {
    this.server.to(`department:${departmentId}`).emit(event, data);
  }

  /**
   * Send dashboard stats update.
   */
  broadcastDashboardUpdate(data: any) {
    this.server.emit(WS_EVENTS.DASHBOARD_UPDATE, data);
  }

  /**
   * Send notification to a specific user.
   */
  sendToUser(userId: string, event: string, data: any) {
    this.server.to(`user:${userId}`).emit(event, data);
  }

  /**
   * Get connected clients count.
   */
  getConnectedCount(): number {
    return this.connectedClients.size;
  }
}
