import classNames from 'classnames';
import PropTypes from 'prop-types';
import React from 'react';

import {MODE_INFO, getLastUiMode} from './ui-mode.js';
import ThemeToggle from './theme-toggle.jsx';
import WindowControls from './window-controls.jsx';
import {desktopProjects, isDesktop} from '../desktop.js';
import styles from './shell.css';

const Logo = () => (
    <svg className={styles.chooserLogo} viewBox="0 0 48 48">
        <path d="M24 4 42 14.5v19L24 44 6 33.5v-19z" fill="#855cd6" />
        <path d="M24 4 42 14.5 24 25 6 14.5z" fill="#b39ded" />
        <path d="M24 25v19L6 33.5v-19z" fill="#6a42b8" />
        <path d="M24 25 42 14.5v19L24 44z" fill="#714eb6" />
    </svg>
);

const MockTurboWarp = () => (
    <div className={classNames(styles.mock, styles.mockTurbo)}>
        <div className={styles.mockTurboBar} />
        <div className={styles.mockTurboBody}>
            <div className={styles.mockTurboLeft}>
                <div className={styles.mockCategoryCol}>
                    <span style={{background: '#4c97ff'}} />
                    <span style={{background: '#9966ff'}} />
                    <span style={{background: '#cf63cf'}} />
                    <span style={{background: '#ffab19'}} />
                    <span style={{background: '#5cb1d6'}} />
                </div>
                <div className={styles.mockBlocks}>
                    <span className={styles.mockBlock} style={{background: '#ffab19', width: '70%'}} />
                    <span className={styles.mockBlock} style={{background: '#4c97ff', width: '52%', marginLeft: 10}} />
                    <span className={styles.mockBlock} style={{background: '#9966ff', width: '60%', marginLeft: 10}} />
                    <span className={styles.mockBlock} style={{background: '#4c97ff', width: '44%', marginLeft: 10}} />
                    <span className={styles.mockBlock} style={{background: '#ffab19', width: '64%'}} />
                </div>
            </div>
            <div className={styles.mockTurboRight}>
                <div className={styles.mockStage}>
                    <span className={styles.mockSprite} />
                    <span className={classNames(styles.mockSprite, styles.mockSpriteOrange)} />
                </div>
                <div className={styles.mockSpriteRow}>
                    <span />
                    <span />
                    <span />
                </div>
            </div>
        </div>
    </div>
);

const MockVSCode = () => (
    <div className={classNames(styles.mock, styles.mockVs)}>
        <div className={styles.mockVsBar} />
        <div className={styles.mockVsBody}>
            <div className={styles.mockVsActivity}>
                <span />
                <span />
                <span />
                <span />
            </div>
            <div className={styles.mockVsSide}>
                <span style={{width: '55%'}} />
                <span style={{width: '72%', marginLeft: 6}} />
                <span style={{width: '60%', marginLeft: 6}} />
                <span style={{width: '68%', marginLeft: 6}} />
                <span style={{width: '48%', marginLeft: 6}} />
            </div>
            <div className={styles.mockVsMain}>
                <div className={styles.mockVsTabs}>
                    <span className={styles.mockVsTabActive} />
                    <span />
                    <span />
                    <span />
                </div>
                <div className={styles.mockVsEditor}>
                    <span style={{width: '58%', background: '#ffab19'}} />
                    <span style={{width: '40%', marginLeft: 12, background: '#4c97ff'}} />
                    <span style={{width: '50%', marginLeft: 12, background: '#9966ff'}} />
                    <span style={{width: '34%', background: '#ffab19'}} />
                    <span style={{width: '46%', marginLeft: 12, background: '#4c97ff'}} />
                </div>
                <div className={styles.mockVsStatus} />
            </div>
        </div>
    </div>
);

const MockGodot = () => (
    <div className={classNames(styles.mock, styles.mockGodot)}>
        <div className={styles.mockGodotTop}>
            <span className={styles.mockGodotTabActive}>2D</span>
            <span>3D</span>
            <span>代码</span>
            <span>舞台</span>
            <span>商店</span>
        </div>
        <div className={styles.mockGodotBody}>
            <div className={styles.mockGodotLeft}>
                <span style={{width: '70%'}} />
                <span style={{width: '86%', marginLeft: 5}} />
                <span style={{width: '64%', marginLeft: 5}} />
                <span style={{width: '78%', marginLeft: 5}} />
            </div>
            <div className={styles.mockGodotCenter}>
                <div className={styles.mockGodotCanvas}>
                    <span className={styles.mockSprite} />
                    <span className={classNames(styles.mockSprite, styles.mockSpriteOrange)} />
                </div>
                <div className={styles.mockGodotCode}>
                    <span style={{width: '55%'}} />
                    <span style={{width: '38%'}} />
                    <span style={{width: '46%'}} />
                </div>
            </div>
            <div className={styles.mockGodotRight}>
                <div className={styles.mockStage}>
                    <span className={styles.mockSprite} />
                </div>
                <div className={styles.mockGodotInspector}>
                    <span style={{width: '70%'}} />
                    <span style={{width: '52%'}} />
                    <span style={{width: '62%'}} />
                </div>
            </div>
        </div>
    </div>
);

const MODE_ORDER = ['godot', 'turbowarp', 'vscode'];
const MODE_MOCKS = {
    turbowarp: MockTurboWarp,
    vscode: MockVSCode,
    godot: MockGodot
};

const ModeChooser = ({onChoose}) => {
    const lastMode = getLastUiMode();
    const [assoc, setAssoc] = React.useState(null);
    const projects = desktopProjects();
    React.useEffect(() => {
        if (!projects || !projects.assocState) return;
        projects.assocState().then(setAssoc).catch(() => setAssoc(null));
    }, [projects]);
    const handleRegisterAssoc = () => {
        if (!projects || !projects.registerAssoc) return;
        projects.registerAssoc().then(setAssoc).catch(() => setAssoc({ok: false}));
    };
    return (
        <div className={styles.chooser}>
            {isDesktop() ? <div className={styles.desktopDragBar} /> : null}
            <div className={styles.chooserTopRight}>
                <ThemeToggle />
                {isDesktop() ? <WindowControls variant="light" /> : null}
            </div>
            <div className={styles.chooserGlow} />
            <div className={styles.chooserPanel}>
                <div className={styles.chooserBrand}>
                    <Logo />
                    <div>
                        <div className={styles.chooserBrandName}>FloorWarp</div>
                        <div className={styles.chooserBrandTag}>3D 积木编辑器 · 2D 画布 / 3D 视口 / 代码 / 舞台</div>
                    </div>
                </div>
                <h1 className={styles.chooserTitle}>选择界面模式</h1>
                <p className={styles.chooserSubtitle}>三种模式共用同一份项目：3D 视口、2D 画布、代码与舞台随时切换，不用重开工程。</p>
                <div className={styles.chooserCards}>
                    {MODE_ORDER.map(id => {
                        const info = MODE_INFO[id];
                        const Mock = MODE_MOCKS[id];
                        return (
                            <button
                                key={id}
                                className={classNames(
                                    styles.chooserCard,
                                    id === 'godot' && styles.chooserCardFeatured,
                                    lastMode === id && styles.chooserCardLast
                                )}
                                type="button"
                                onClick={() => onChoose(id)}
                            >
                                {lastMode === id ? (
                                    <span className={styles.chooserLastBadge}>上次使用</span>
                                ) : null}
                                <div className={styles.chooserCardPreview}>
                                    <Mock />
                                </div>
                                <div className={styles.chooserCardBody}>
                                    <div className={styles.chooserCardTitle}>{info.title}</div>
                                    <div className={styles.chooserCardSubtitle}>{info.subtitle}</div>
                                </div>
                            </button>
                        );
                    })}
                </div>
                {projects ? (
                    <div className={styles.chooserFooter}>
                        <span>
                            {assoc && assoc.registered
                                ? '已添加「打开方式：FloorWarp」，双击 .sb3 项目可直接打开。'
                                : '添加「打开方式：FloorWarp」后，双击 .sb3 项目可直接打开。'}
                        </span>
                        <button
                            className={styles.chooserAssocBtn}
                            type="button"
                            onClick={handleRegisterAssoc}
                        >{assoc && assoc.registered ? '重新注册' : '添加打开方式'}</button>
                    </div>
                ) : null}
            </div>
        </div>
    );
};

ModeChooser.propTypes = {
    onChoose: PropTypes.func.isRequired
};

export default ModeChooser;
