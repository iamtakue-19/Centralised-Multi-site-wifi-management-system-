FROM python:3.11-slim

WORKDIR /app

COPY ap_agent.py .

RUN pip install requests

CMD ["python", "ap_agent.py"]