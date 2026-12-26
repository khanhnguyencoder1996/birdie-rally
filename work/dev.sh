#!/bin/bash
cd "$(dirname "$0")"; bash bundle.sh main && sed 's#__MAIN__#<script type="module" src="main.bundle.js"></script><script src="film.js"></script>#;s#__FONT__#../assets/fonts/#g' ../src/shell.html > main.html
