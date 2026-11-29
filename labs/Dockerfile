# The lab images. Target "lab" (cloudshell-lab) serves every course; build it with `npm run build-labs`.
# Target "docker" (cloudshell-lab-docker) adds a Docker engine for the Docker course on cloud labs, where each
# lab is its own VM; locally that course uses docker:dind instead. GitHub Actions publishes both.
FROM ubuntu:24.04 AS lab

ARG TERRAFORM_VERSION=1.9.8
ARG ACTIONLINT_VERSION=1.7.7
ENV DEBIAN_FRONTEND=noninteractive

# Everything the lessons call: process, network and editing tools, git, jq, zip, ssh-keygen, cron
RUN apt-get update && apt-get install -y --no-install-recommends \
      bash-completion ca-certificates curl wget iputils-ping iproute2 dnsutils net-tools \
      procps psmisc nano vim-tiny less tree file jq git openssh-client zip unzip cron \
      iptables sudo python3 \
    && rm -rf /var/lib/apt/lists/*

# AWS CLI v2, Terraform and actionlint, for whichever CPU this is built on
RUN set -eux; arch="$(dpkg --print-architecture)"; uarch="$(uname -m)"; cd /tmp; \
    curl -fsSL "https://awscli.amazonaws.com/awscli-exe-linux-${uarch}.zip" -o awscli.zip; \
    unzip -q awscli.zip && ./aws/install && rm -rf aws awscli.zip; \
    curl -fsSL "https://releases.hashicorp.com/terraform/${TERRAFORM_VERSION}/terraform_${TERRAFORM_VERSION}_linux_${arch}.zip" -o tf.zip; \
    unzip -q tf.zip terraform -d /usr/local/bin && rm tf.zip; \
    curl -fsSL "https://github.com/rhysd/actionlint/releases/download/v${ACTIONLINT_VERSION}/actionlint_${ACTIONLINT_VERSION}_linux_${arch}.tar.gz" \
      | tar -xz -C /usr/local/bin actionlint

# SQLite for the SQL course (its own layer so adding it does not invalidate the cached tool downloads above)
RUN apt-get update && apt-get install -y --no-install-recommends sqlite3 && rm -rf /var/lib/apt/lists/*

# A mock AWS (moto) for the AWS and Terraform courses on cloud labs; it answers as http://localstack:4566,
# like the LocalStack container used locally. Cloud labs start it on demand (see src/lib/cloudLabs.ts).
ARG MOTO_VERSION=5.2.6
RUN apt-get update && apt-get install -y --no-install-recommends python3-venv && rm -rf /var/lib/apt/lists/* \
    && python3 -m venv /opt/moto && /opt/moto/bin/pip install --no-cache-dir "moto[server]==${MOTO_VERSION}" \
    && ln -s /opt/moto/bin/moto_server /usr/local/bin/moto_server

# Git works out of the box, and "github.com/cloudcorp/*" resolves to local practice remotes (labs have no GitHub access)
COPY seed-remotes.sh /tmp/seed-remotes.sh
RUN git config --system user.name "CloudShell Student" \
    && git config --system user.email "student@cloudshell.local" \
    && git config --system init.defaultBranch main \
    && git config --system url."/srv/git/".insteadOf "https://github.com/cloudcorp/" \
    && git config --system --add safe.directory '*' \
    && sh /tmp/seed-remotes.sh && rm /tmp/seed-remotes.sh

# The SQL course's practice shop database (lessons build /workspace/shop.db from it)
COPY shop.sql /opt/labs/shop.sql

# A system log to search in the log-analysis lessons (containers have no syslog daemon)
COPY syslog /var/log/syslog

WORKDIR /workspace
CMD ["/bin/bash"]

# The Docker course on cloud labs: the same lab plus a real Docker engine (started by the lab, not as PID 1)
FROM lab AS docker
RUN apt-get update && apt-get install -y --no-install-recommends docker.io docker-buildx docker-compose-v2 \
    && rm -rf /var/lib/apt/lists/*
