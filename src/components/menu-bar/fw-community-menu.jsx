import React from 'react';
import {MenuItem} from '../menu/menu.jsx';
import styles from './settings-menu.css';

// 社区站点地址（换域名时只改这里）
const COMMUNITY_URL = 'https://4mumqsc269z7a.doubao.link/app/app_17mybgb9dbe';

const openCommunity = () => {
    // 主进程的 setWindowOpenHandler 会把外链交给系统浏览器
    window.open(COMMUNITY_URL, '_blank', 'noopener');
};

const FWCommunityMenu = () => (
    <MenuItem onClick={openCommunity}>
        <div className={styles.option}>
            <svg
                width={24}
                height={24}
                viewBox="0 0 24 24"
                fill="none"
                stroke="#8b5cf6"
                strokeWidth="1.7"
                strokeLinejoin="round"
                aria-hidden="true"
            >
                <circle cx="9" cy="8" r="3.2" />
                <path d="M3.6 19c.5-3.2 2.8-5 5.4-5s4.9 1.8 5.4 5" />
                <path d="M15.6 5.4a3 3 0 0 1 0 5.2M17.2 14.4c1.9.6 3.1 2.2 3.4 4.6" />
            </svg>
            FloorWarp 社区
        </div>
    </MenuItem>
);

export default FWCommunityMenu;
