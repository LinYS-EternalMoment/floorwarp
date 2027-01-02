import PropTypes from 'prop-types';
import React from 'react';

// 顶栏快捷操作的统一 SVG 图标，替代 emoji 字符。20x20 视口，跟随 currentColor。
const PATHS = {
    play: <path d="M7 5.5v9l7.5-4.5z" fill="currentColor" />,
    stop: <rect x="5" y="5" width="10" height="10" rx="1.5" fill="currentColor" />,
    code: (
        <path d="M7 5 3 10l4 5M13 5l4 5-4 5" stroke="currentColor" strokeWidth="1.7" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    ),
    command: (
        <React.Fragment>
            <rect x="4" y="5" width="12" height="10" rx="2" fill="none" stroke="currentColor" strokeWidth="1.6" />
            <path d="M7 10h6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </React.Fragment>
    ),
    help: (
        <React.Fragment>
            <circle cx="10" cy="10" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
            <path d="M8.2 8.4a1.9 1.9 0 1 1 2.6 1.8c-.6.3-.8.7-.8 1.4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" fill="none" />
            <circle cx="10" cy="13.6" r="0.9" fill="currentColor" />
        </React.Fragment>
    ),
    settings: (
        <React.Fragment>
            <path d="M5 7h10M5 10h10M5 13h10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            <circle cx="9" cy="7" r="1.5" fill="currentColor" />
            <circle cx="13" cy="10" r="1.5" fill="currentColor" />
            <circle cx="7" cy="13" r="1.5" fill="currentColor" />
        </React.Fragment>
    ),
    extensions: (
        <React.Fragment>
            <rect x="5" y="5" width="6" height="6" rx="1" fill="currentColor" />
            <rect x="9" y="9" width="6" height="6" rx="1" fill="currentColor" opacity="0.75" />
        </React.Fragment>
    ),
    terminal: (
        <React.Fragment>
            <rect x="4" y="5" width="12" height="10" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
            <path d="M6.5 8l2.5 2-2.5 2M10.5 12h3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </React.Fragment>
    ),
    switch: (
        <path d="M5 8h8.5L11 5.5M15 12H6.5L9 14.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    ),
    // 反编译：把积木「拆开还原」的意象（方块 + 向外箭头）
    decompile: (
        <React.Fragment>
            <rect x="4" y="4" width="8" height="8" rx="1.2" fill="none" stroke="currentColor" strokeWidth="1.6" />
            <path d="M10 10h6M13.2 7.8 15.5 10l-2.3 2.2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
            <path d="M5.5 15.5h6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </React.Fragment>
    )
};

const TopbarIcon = ({name, size = 16}) => (
    <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true">
        {PATHS[name] || null}
    </svg>
);

TopbarIcon.propTypes = {
    name: PropTypes.oneOf(Object.keys(PATHS)).isRequired,
    size: PropTypes.number
};

export default TopbarIcon;
