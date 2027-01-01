import PropTypes from 'prop-types';
import React from 'react';
import {connect} from 'react-redux';
import VM from 'scratch-vm';

import {
    closeCreateSpriteModal,
    openSpriteLibrary
} from '../reducers/modals';
import {activateTab, BLOCKS_TAB_INDEX, COSTUMES_TAB_INDEX} from '../reducers/editor-tab';
import {PRIMITIVE_DEFINITIONS} from './model.js';
import {create3DSprite} from './engine.js';
import {emptySprite} from '../lib/empty-assets';
import {getSpriteLibrary} from '../lib/libraries/tw-async-libraries';
import {handleFileUpload, spriteUpload} from '../lib/file-uploader.js';
import randomizeSpritePosition from '../lib/randomize-sprite-position';
import log from '../lib/log';
import styles from './create-sprite-modal.css';

const shapeColors = {
    cube: ['#8fc1ff', '#4c9aff', '#2f6feb'],
    sphere: ['#d9c8ff', '#9966ff', '#b02a2a'],
    cylinder: ['#9af0c8', '#39d98a', '#1e9e61'],
    cone: ['#ffe59a', '#ffcc4d', '#d99b1c'],
    torus: ['#e3b8ff', '#c77dff', '#8f45c9'],
    plane: ['#cfdcef', '#8fa3bf', '#5d7190'],
    icosphere: ['#ffb3c4', '#ff6b8b', '#c9375b'],
    empty: ['#b9c4d4', '#7c8aa0', '#4d5a70']
};

const ShapeGlyph = ({shape, size}) => {
    const colors = shapeColors[shape] || shapeColors.cube;
    const common = {width: size, height: size, viewBox: '0 0 48 48', className: styles.shapeIcon};
    switch (shape) {
    case 'sphere':
        return (
            <svg {...common}>
                <circle cx="24" cy="24" r="16" fill={colors[1]} />
                <ellipse cx="19" cy="18" rx="6" ry="4" fill={colors[0]} transform="rotate(-25 19 18)" />
                <path d="M36 20a14 14 0 0 1-20 18" fill="none" stroke={colors[2]} strokeWidth="3" strokeLinecap="round" />
            </svg>
        );
    case 'cylinder':
        return (
            <svg {...common}>
                <path d="M11 15v16c0 3.3 5.8 6 13 6s13-2.7 13-6V15z" fill={colors[1]} />
                <ellipse cx="24" cy="15" rx="13" ry="6" fill={colors[0]} />
                <path d="M11 25c0 3.3 5.8 6 13 6s13-2.7 13-6" fill="none" stroke={colors[2]} strokeWidth="2" opacity="0.6" />
            </svg>
        );
    case 'cone':
        return (
            <svg {...common}>
                <path d="M24 8 38 34c0 3-6.3 5-14 5s-14-2-14-5z" fill={colors[1]} />
                <path d="M24 8 24 39c-7.7 0-14-2-14-5z" fill={colors[2]} opacity="0.45" />
                <ellipse cx="24" cy="34" rx="14" ry="5" fill={colors[2]} opacity="0.55" />
            </svg>
        );
    case 'torus':
        return (
            <svg {...common}>
                <ellipse cx="24" cy="24" rx="17" ry="11" fill="none" stroke={colors[1]} strokeWidth="9" />
                <ellipse cx="24" cy="22" rx="17" ry="11" fill="none" stroke={colors[0]} strokeWidth="3" strokeDasharray="26 60" />
                <ellipse cx="24" cy="25" rx="17" ry="11" fill="none" stroke={colors[2]} strokeWidth="2" strokeDasharray="18 70" strokeDashoffset="40" />
            </svg>
        );
    case 'plane':
        return (
            <svg {...common}>
                <path d="M6 32 24 20l18 6-18 12z" fill={colors[1]} />
                <path d="M6 32 24 20l4 3-14 11z" fill={colors[0]} opacity="0.7" />
                <path d="M24 20l4 3 14 3-14 4-4-4z" fill={colors[2]} opacity="0.55" />
            </svg>
        );
    case 'icosphere':
        return (
            <svg {...common}>
                <path d="M24 7 39 16v16L24 41 9 32V16z" fill={colors[1]} />
                <path d="M24 7 39 16 24 24 9 16z" fill={colors[0]} />
                <path d="M24 24v17L9 32V16z" fill={colors[2]} opacity="0.7" />
                <path d="M24 24 9 16M24 24l15-8M24 24v17" fill="none" stroke="#ffffff" strokeWidth="1.4" opacity="0.45" />
            </svg>
        );
    case 'empty':
        return (
            <svg {...common}>
                <path d="M24 8 38 16v16L24 40 10 32V16z" fill="none" stroke={colors[1]} strokeWidth="2.4" strokeDasharray="5 4" strokeLinejoin="round" />
            </svg>
        );
    default:
        return (
            <svg {...common}>
                <path d="M24 7 39 15.5v17L24 41 9 32.5v-17z" fill={colors[1]} />
                <path d="M24 7 39 15.5 24 24 9 15.5z" fill={colors[0]} />
                <path d="M24 24v17L9 32.5v-17z" fill={colors[2]} />
                <path d="M24 24 39 15.5v17L24 41z" fill={colors[1]} opacity="0.72" />
            </svg>
        );
    }
};
ShapeGlyph.propTypes = {
    shape: PropTypes.string.isRequired,
    size: PropTypes.number
};
ShapeGlyph.defaultProps = {
    size: 40
};

class CreateSpriteModal extends React.Component {
    constructor (props) {
        super(props);
        this.state = {
            step: 'choose',
            shape: 'cube',
            name: this.getDefaultName(props.vm),
            busy: false
        };
        this.nameInput = null;
        this.fileInput = null;
        this.setFileInput = this.setFileInput.bind(this);
        this.setNameInput = this.setNameInput.bind(this);
        this.handleKeyDown = this.handleKeyDown.bind(this);
        this.handleUploadChange = this.handleUploadChange.bind(this);
        this.handleChoose2D = this.handleChoose2D.bind(this);
        this.handleChoose3D = this.handleChoose3D.bind(this);
        this.handleBack = this.handleBack.bind(this);
        this.handleNameChange = this.handleNameChange.bind(this);
        this.handleCreate3D = this.handleCreate3D.bind(this);
        this.handleOpenLibrary = this.handleOpenLibrary.bind(this);
        this.handleSurprise = this.handleSurprise.bind(this);
        this.handlePaint = this.handlePaint.bind(this);
        this.handleUploadClick = this.handleUploadClick.bind(this);
    }
    componentDidMount () {
        window.addEventListener('keydown', this.handleKeyDown);
    }
    componentWillUnmount () {
        window.removeEventListener('keydown', this.handleKeyDown);
    }
    getDefaultName (vm) {
        const targets = vm && vm.runtime && vm.runtime.targets ? vm.runtime.targets : [];
        const names = new Set(targets.map(target => target.getName && target.getName()));
        let index = 1;
        while (names.has(`3D 角色 ${index}`)) index++;
        return `3D 角色 ${index}`;
    }
    setFileInput (input) {
        this.fileInput = input;
    }
    setNameInput (input) {
        this.nameInput = input;
    }
    handleKeyDown (event) {
        if (event.key === 'Escape' && !this.state.busy) {
            this.props.onClose();
        }
    }
    handleChoose2D () {
        this.setState({step: '2d'});
    }
    handleChoose3D () {
        this.setState({
            step: '3d',
            name: this.getDefaultName(this.props.vm)
        }, () => {
            if (this.nameInput) {
                this.nameInput.focus();
                this.nameInput.select();
            }
        });
    }
    handleBack () {
        this.setState({step: 'choose'});
    }
    handleNameChange (event) {
        this.setState({name: event.target.value});
    }
    handleOpenLibrary () {
        this.props.onClose();
        this.props.onOpenLibrary();
    }
    handleSurprise () {
        getSpriteLibrary().then(spriteLibraryContent => {
            const surpriseSprites = spriteLibraryContent.filter(sprite =>
                (sprite.tags.indexOf('letters') === -1) && (sprite.tags.indexOf('numbers') === -1));
            const item = surpriseSprites[Math.floor(Math.random() * surpriseSprites.length)];
            randomizeSpritePosition(item);
            this.props.onClose();
            return this.props.vm.addSprite(JSON.stringify(item));
        }).then(() => {
            this.props.onActivateTab(BLOCKS_TAB_INDEX);
        }).catch(err => log.error(err));
    }
    handlePaint () {
        const emptyItem = emptySprite('角色1', 'Pop', '造型1');
        this.props.onClose();
        this.props.vm.addSprite(JSON.stringify(emptyItem)).then(() => {
            setTimeout(() => {
                this.props.onActivateTab(COSTUMES_TAB_INDEX);
            });
        }).catch(err => log.error(err));
    }
    handleUploadClick () {
        if (this.fileInput) this.fileInput.click();
    }
    handleUploadChange (e) {
        const vm = this.props.vm;
        this.props.onClose();
        handleFileUpload(e.target, (buffer, fileType, fileName) => {
            spriteUpload(buffer, fileType, fileName, vm, newSprite => {
                vm.addSprite(newSprite).then(() => {
                    this.props.onActivateTab(BLOCKS_TAB_INDEX);
                }).catch(err => log.error(err));
            });
        });
    }
    handleCreate3D () {
        if (this.state.busy) return;
        this.setState({busy: true});
        const name = (this.state.name || '').trim() || '3D 角色';
        create3DSprite(this.props.vm, {shape: this.state.shape, name}).then(() => {
            this.props.onClose();
            setTimeout(() => {
                this.props.onActivateTab(COSTUMES_TAB_INDEX);
            }, 30);
        }).catch(err => {
            log.error(err);
            this.setState({busy: false});
        });
    }
    renderChoose () {
        return (
            <React.Fragment>
                <p className={styles.subtitle}>
                    FloorWarp 支持两种角色：2D 角色与经典 Scratch 一致；3D 角色拥有独立的 3D 模型、
                    物理引擎和类似 Blender 的建模界面。
                </p>
                <div className={styles.typeGrid}>
                    <button
                        className={styles.typeCard}
                        type="button"
                        onClick={this.handleChoose2D}
                    >
                        <span className={styles.typeTag}>Scratch 经典</span>
                        <svg className={styles.typeIcon} viewBox="0 0 56 56">
                            <rect x="7" y="9" width="42" height="38" rx="7" fill="#eef3fb" stroke="#8fb3ff" strokeWidth="2" />
                            <rect x="14" y="17" width="15" height="13" rx="3" fill="#4c9aff" />
                            <circle cx="36" cy="23" r="5.5" fill="#ffab19" />
                            <rect x="14" y="34" width="28" height="5" rx="2.5" fill="#cfd9ea" />
                        </svg>
                        <span className={styles.typeName}>2D 角色</span>
                        <span className={styles.typeDesc}>
                            从角色库选择、随机、绘制或上传。使用经典的平面舞台与造型编辑器。
                        </span>
                    </button>
                    <button
                        className={`${styles.typeCard} ${styles.typeCard3d}`}
                        type="button"
                        onClick={this.handleChoose3D}
                    >
                        <span className={styles.typeTag}>FloorWarp 3D</span>
                        <svg className={styles.typeIcon} viewBox="0 0 56 56">
                            <path d="M28 6 47 16.5v21L28 48 9 37.5v-21z" fill="#ff4c4c" />
                            <path d="M28 6 47 16.5 28 27 9 16.5z" fill="#ff8c8c" />
                            <path d="M28 27v21L9 37.5v-21z" fill="#b02a2a" />
                            <path d="M28 27 47 16.5v21L28 48z" fill="#cc3333" />
                        </svg>
                        <span className={styles.typeName}>3D 角色</span>
                        <span className={styles.typeDesc}>
                            选择初始几何体创建 3D 模型。点击上方「造型」即可进入 Blender 风格建模界面。
                        </span>
                    </button>
                </div>
            </React.Fragment>
        );
    }
    render2D () {
        return (
            <React.Fragment>
                <button className={styles.backLink} type="button" onClick={this.handleBack}>← 返回选择角色类型</button>
                <h3 className={styles.stepTitle}>创建 2D 角色</h3>
                <div className={styles.twoDGrid}>
                    <button className={styles.optionButton} type="button" onClick={this.handleOpenLibrary}>
                        从角色库选择
                        <span className={styles.optionHint}>浏览 FloorWarp 内置的经典 2D 角色</span>
                    </button>
                    <button className={styles.optionButton} type="button" onClick={this.handleSurprise}>
                        随机角色
                        <span className={styles.optionHint}>随机抽取一个角色加入项目</span>
                    </button>
                    <button className={styles.optionButton} type="button" onClick={this.handlePaint}>
                        绘制新角色
                        <span className={styles.optionHint}>创建一个空白角色并打开 2D 造型编辑器</span>
                    </button>
                    <button className={styles.optionButton} type="button" onClick={this.handleUploadClick}>
                        上传角色
                        <span className={styles.optionHint}>支持 .sprite3、.png、.svg 等文件</span>
                    </button>
                </div>
                <input
                    accept=".svg, .png, .bmp, .jpg, .jpeg, .jfif, .webp, .sprite2, .sprite3, .gif"
                    className={styles.hiddenInput}
                    multiple
                    ref={this.setFileInput}
                    type="file"
                    onChange={this.handleUploadChange}
                />
            </React.Fragment>
        );
    }
    render3D () {
        const {shape, name, busy} = this.state;
        return (
            <React.Fragment>
                <button className={styles.backLink} type="button" onClick={this.handleBack}>← 返回选择角色类型</button>
                <h3 className={styles.stepTitle}>创建 3D 角色</h3>
                <label className={styles.fieldLabel} htmlFor="fw3d-sprite-name">角色名称</label>
                <input
                    className={styles.nameInput}
                    id="fw3d-sprite-name"
                    maxLength={40}
                    ref={this.setNameInput}
                    type="text"
                    value={name}
                    onChange={this.handleNameChange}
                    onKeyDown={e => {
                        if (e.key === 'Enter') this.handleCreate3D();
                    }}
                />
                <label className={styles.fieldLabel}>初始几何体（可在建模界面中继续编辑）</label>
                <div className={styles.shapeGrid}>
                    {PRIMITIVE_DEFINITIONS.map(def => (
                        <button
                            className={`${styles.shapeCard} ${shape === def.id ? styles.shapeCardSelected : ''}`}
                            key={def.id}
                            type="button"
                            onClick={() => this.setState({shape: def.id})}
                        >
                            <ShapeGlyph shape={def.id} />
                            {def.label}
                        </button>
                    ))}
                </div>
                <div className={styles.tipBanner}>
                    创建后角色会立即出现在舞台上；点击编辑器顶部的「造型」选项卡，
                    将打开 Blender 风格的 3D 建模界面（物体模式 / 编辑模式、挤出、细分、挤出变换手柄、材质与场景世界设置）。
                </div>
                <div className={styles.actions}>
                    <button className={styles.secondaryButton} type="button" onClick={this.props.onClose}>取消</button>
                    <button
                        className={styles.primaryButton}
                        disabled={busy}
                        type="button"
                        onClick={this.handleCreate3D}
                    >
                        {busy ? '创建中…' : '创建 3D 角色'}
                    </button>
                </div>
            </React.Fragment>
        );
    }
    render () {
        const {step} = this.state;
        const title = step === 'choose' ? '创建新角色' : (step === '2d' ? '2D 角色' : '3D 角色');
        return (
            <div
                className={styles.backdrop}
                role="presentation"
                onMouseDown={e => {
                    if (e.target === e.currentTarget && !this.state.busy) this.props.onClose();
                }}
            >
                <div className={styles.dialog} role="dialog" aria-label="创建新角色">
                    <div className={styles.header}>
                        <div className={styles.title}>
                            <span className={styles.brandBadge}>FLOORWARP</span>
                            {title}
                        </div>
                        <button className={styles.closeButton} type="button" onClick={this.props.onClose}>×</button>
                    </div>
                    {step === 'choose' ? this.renderChoose() : null}
                    {step === '2d' ? this.render2D() : null}
                    {step === '3d' ? this.render3D() : null}
                </div>
            </div>
        );
    }
}

CreateSpriteModal.propTypes = {
    onActivateTab: PropTypes.func.isRequired,
    onClose: PropTypes.func.isRequired,
    onOpenLibrary: PropTypes.func.isRequired,
    vm: PropTypes.instanceOf(VM).isRequired
};

const mapStateToProps = state => ({
    vm: state.scratchGui.vm
});

const mapDispatchToProps = dispatch => ({
    onClose: () => dispatch(closeCreateSpriteModal()),
    onOpenLibrary: () => dispatch(openSpriteLibrary()),
    onActivateTab: tabIndex => dispatch(activateTab(tabIndex))
});

export default connect(mapStateToProps, mapDispatchToProps)(CreateSpriteModal);
