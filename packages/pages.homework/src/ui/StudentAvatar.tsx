import { Avatar, AvatarFallback } from '@xipkg/avatar';

export const StudentAvatar = ({ name }: { name: string }) => (
  <Avatar size="s">
    <AvatarFallback size="s">{name.trim().charAt(0).toUpperCase() || '?'}</AvatarFallback>
  </Avatar>
);
