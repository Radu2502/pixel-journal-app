FROM mcr.microsoft.com/devcontainers/base:ubuntu

# openssh-client and python3-pil come from the base image today. They are named
# here anyway: both were assumed rather than declared, and both went missing on
# 30 August when the container was rebuilt. A dependency nobody writes down is a
# dependency that comes back only by luck.
RUN apt-get update && apt-get install -y --no-install-recommends \
    git curl jq tmux fzf ripgrep less openssh-client python3-pil \
    && rm -rf /var/lib/apt/lists/*

# Pillow is what draws every sprite — scripts/build-cursors.py, the two palette
# builders, scripts/audit-sondaj.py. Verified at build time rather than trusted:
# without it the audit does not fail, it never runs, and a sprite ships
# unchecked. This line is the difference between a red build and a silent one.
RUN python3 -c "from PIL import Image; import PIL; print('Pillow', PIL.__version__)"


USER vscode

# ~/.ssh/known_hosts, scanned and then verified against the fingerprints GitHub
# publishes. Lost twice — 21 and 30 August — because nothing declared it, and
# the SSH keys themselves never were lost: they arrive through the agent socket
# the host forwards. Only the host key was missing, which is why `git fetch`
# came back asking to confirm an authenticity prompt nobody can answer in a
# non-interactive build.
#
# The scan is not trusted on its own — keyscan will happily record whatever
# answers on port 22, which is exactly the attack the file exists to stop. The
# three fingerprints below are GitHub's published ones; the build fails if the
# scan disagrees with them in either direction, so an added key is as loud as a
# substituted one. If GitHub ever rotates a host key this line goes red on the
# next rebuild, and that is the intended way to find out.
RUN mkdir -p ${HOME}/.ssh && chmod 700 ${HOME}/.ssh && \
    ssh-keyscan -t rsa,ecdsa,ed25519 github.com > /tmp/gh.keys 2>/dev/null && \
    ssh-keygen -lf /tmp/gh.keys | awk '{print $2}' | sort > /tmp/gh.seen && \
    printf '%s\n' \
      'SHA256:+DiY3wvvV6TuJJhbpZisF/zLDA0zPMSvHdkr4UvCOqU' \
      'SHA256:p2QAMXNIC1TJYWeIOttrVc98/R1BUFWu3/LiyKgUfQM' \
      'SHA256:uNiVztksCsDhcc0u9e8BujQXVUpKZIDTMczCvj3tD2s' \
      | sort > /tmp/gh.expected && \
    diff /tmp/gh.expected /tmp/gh.seen && \
    install -m 600 /tmp/gh.keys ${HOME}/.ssh/known_hosts && \
    rm -f /tmp/gh.keys /tmp/gh.seen /tmp/gh.expected

RUN mkdir -p ${HOME}/.oh-my-zsh/custom/themes && \
    git clone --depth=1 https://github.com/romkatv/powerlevel10k.git \
    ${HOME}/.oh-my-zsh/custom/themes/powerlevel10k

RUN sed -i 's/ZSH_THEME=.*/ZSH_THEME="powerlevel10k\/powerlevel10k"/' ${HOME}/.zshrc || \
    echo 'ZSH_THEME="powerlevel10k/powerlevel10k"' >> ${HOME}/.zshrc

RUN echo '[[ -f ~/.p10k.zsh ]] && source ~/.p10k.zsh' >> ${HOME}/.zshrc

COPY --chown=vscode:vscode .p10k.zsh /home/vscode/.p10k.zsh

RUN printf 'set -g default-shell /usr/bin/zsh\nset -g mouse on\nset -g history-limit 10000\n' > /home/vscode/.tmux.conf

RUN git config --global user.name "Radu Balan" && \
    git config --global user.email "radu2502@gmail.com"

RUN curl -fsSL https://raw.githubusercontent.com/rtk-ai/rtk/refs/heads/master/install.sh | sh && \
    echo 'export PATH="$HOME/.local/bin:$PATH"' >> ${HOME}/.zshrc
# PATH stă aici, nu în containerEnv: backend-ul WebStorm nu substituie
# ${containerEnv:PATH} și îl scrie literal în Dockerfile-ul generat, unde
# Docker îl refuză ca modificator ":P". Build picat, 24 august.
ENV PATH="/home/vscode/.local/bin:${PATH}"
