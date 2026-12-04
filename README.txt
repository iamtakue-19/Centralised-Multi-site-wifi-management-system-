# Centralised Multi-Site Wi-Fi Management System

**A Vendor-Neutral Centralised Wireless Network Management Platform**

## 1. Project Overview

The Centralised Multi-Site Wi-Fi Management System is a Network Engineering final-year project developed at the University of Zimbabwe.

The project focuses on developing a vendor-neutral, centralised platform that enables network administrators to monitor and manage wireless Access Points (APs) deployed across multiple locations through a single web-based interface.

The system addresses the challenges associated with managing distributed wireless networks by providing centralised access point monitoring, policy management, client monitoring, network performance tracking and notifications.

The platform is developed using Python and Django, with Docker and GNS3 used to support the testing and emulation environment.

## 2. Project Objectives

The main objectives of the project are to:

- Develop a centralised wireless network management platform.
- Enable access point discovery, registration and monitoring.
- Provide centralised management of wireless network policies.
- Monitor connected clients and access point performance.
- Track bandwidth utilisation and network activity.
- Generate notifications for relevant network events.
- Support the management of access points across multiple network locations.

## 3. System Features

### Centralised Dashboard
Provides an overview of the wireless network, including access point status, connected clients, bandwidth utilisation and notifications.

### Access Point Discovery and Registration
Supports the discovery and registration of wireless access points, allowing administrators to monitor and manage registered devices.

### Access Point Monitoring
Tracks access point availability, performance metrics, uptime and operational status.

### Wireless Policy Management
Provides a centralised interface for configuring and assigning wireless network policies to access points.

### Connected Client Monitoring
Provides visibility into clients connected to managed access points.

### Bandwidth Monitoring
Tracks network traffic and bandwidth utilisation to assist administrators in monitoring network performance.

### Notifications and Alerts
Provides notifications relating to network events and access point activities.

## 4. Technologies and Tools

| Technology | Purpose |
|---|---|
| Python | Backend development |
| Django | Web framework and application logic |
| HTML | Web page structure |
| CSS | Interface styling |
| JavaScript | Frontend functionality |
| Bootstrap | Responsive user interface |
| Docker | Containerisation and testing |
| GNS3 | Network topology emulation |
| VMware Workstation | Virtualisation environment |
| SQLite | Development database |

## 5. System Architecture

The system follows a centralised management architecture.

The central controller provides the management interface and processes information received from managed access points.

The architecture consists of:

1. **Central Controller:** Handles access point registration, monitoring, policy management and network information.
2. **Access Point Agents:** Communicate with the central controller and report access point information and performance metrics.
3. **Management Dashboard:** Provides administrators with a centralised interface for monitoring and managing the wireless network.
4. **Network Emulation Environment:** GNS3 and Docker support the testing of network connectivity and access point communication.

## 6. Project Structure

```text
centralised-multi-site-wifi-management/
│
├── core/
│   ├── models.py
│   ├── views.py
│   ├── serializers.py
│   ├── urls.py
│   └── migrations/
│
├── wifi_controller/
│   ├── settings.py
│   ├── urls.py
│   ├── asgi.py
│   └── wsgi.py
│
├── templates/
│   ├── dashboard.html
│   ├── access_points.html
│   ├── clients.html
│   ├── discover.html
│   ├── policies.html
│   ├── notifications.html
│   └── settings.html
│
├── static/
│   ├── css/
│   └── js/
│
├── manage.py
├── main.py
├── pyproject.toml
├── uv.lock
└── .gitignore
```

## 7. Installation and Setup

### Prerequisites

- Python 3.11 or compatible version
- Git
- A compatible Python environment manager
- Visual Studio Code (recommended)

### Clone the Repository

```bash
git clone https://github.com/iamtakue-19/Centralised-Multi-site-wifi-management-system-.git
```

Navigate into the project directory:

```bash
cd Centralised-Multi-site-wifi-management-system-
```

### Install Dependencies

If using the project's UV environment:

```bash
uv sync
```

### Apply Database Migrations

```bash
uv run python manage.py migrate
```

### Start the Development Server

```bash
uv run python manage.py runserver
```

For access from other devices on the same reachable network:

```bash
uv run python manage.py runserver 0.0.0.0:8000
```

Open the application in your browser:

```text
http://127.0.0.1:8000/
```

*Note: Environment-specific configuration may be required before running the application.*

## 8. Testing and Emulation

GNS3 and VMware Workstation are used to provide a virtual network environment for testing connectivity and communication between network components.

Docker supports the deployment and testing of containerised components.

This environment helps demonstrate the operation of the centralised management system across a simulated multi-site network.

## 9. Project Significance

The project demonstrates the application of software-defined management concepts, network monitoring, automation and centralised administration in wireless networking environments.

It provides a practical approach to addressing the challenges of managing distributed wireless access points through a unified management platform.

## 10. Academic Information

**Institution:** University of Zimbabwe

**Department:** Electronics and Telecommunications

**Programme:** Network Engineering

**Project:** Centralised Multi-Site Wi-Fi Management System

**Project Type:** Final-Year Network Engineering Project

## 11. Author

Developed as part of the Network Engineering final-year project at the University of Zimbabwe.

## 12. License

This project is an academic development project. Licensing and reuse permissions should be established by the project author.