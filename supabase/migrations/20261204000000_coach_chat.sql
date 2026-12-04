-- General chat with the coach reuses chat_messages (context = 'coach', meal_id null).
create index if not exists chat_messages_user_context_idx on chat_messages (user_id, context, created_at);