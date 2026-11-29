# The lab image for the Linux, Bash, Git, GitHub Actions, AWS and Terraform courses.
# Build it once with `npm run build-labs` (the Docker course uses docker:dind instead).
FROM ubuntu:24.04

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
