from enum import Enum


class Provider(str, Enum):
    TELEGRAM = "telegram"
    # Сайт/веб-виджет: синхронный вход через POST /chat/message.
    WEB = "web"
