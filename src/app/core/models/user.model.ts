export interface UserNotification {
  data: unknown;
  timestamp: string;
}

export interface User {
  id: number;
  username: string;
  email: string | null;
  holyname: string | null;
  fullname: string;
  phone_number: string | null;
  birthday: string | null;
  holy_birthday: string | null;
  type: string;
  class: string | null;
  avatar: string;
  avatarMimeType: string;
  avatarLocation: string;
  notifications: UserNotification[];
  createdAt: string;
  updatedAt: string;
}
