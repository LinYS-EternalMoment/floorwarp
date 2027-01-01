import React from 'react';
import {connect} from 'react-redux';
import PropTypes from 'prop-types';
import log from './log';
import {getIsShowingProject} from '../reducers/project-state';

const PACKAGER_URL = 'https://packager.turbowarp.org';
const PACKAGER_ORIGIN = PACKAGER_URL;

/**
 * 当前项目是否包含 FloorWarp 专有内容（3D 角色、动画或 floorwarp3d 积木）。
 * TurboWarp Packager 不认识 FloorWarp 私有扩展，打出的作品会直接报 Unknown extension 无法运行。
 */
const hasFloorwarp3DContent = vm => {
    try {
        const runtime = vm && vm.runtime;
        if (!runtime) return false;
        const targets = runtime.targets || [];
        return targets.some(target => {
            if (!target) return false;
            const data = target.sprite && target.sprite.fw3d;
            if (data && ((Array.isArray(data.models) && data.models.length > 0) ||
                (Array.isArray(data.animations) && data.animations.length > 0))) {
                return true;
            }
            const blocks = target.blocks && target.blocks._blocks;
            if (blocks && typeof blocks === 'object') {
                return Object.keys(blocks).some(id => {
                    const block = blocks[id];
                    return block && typeof block.opcode === 'string' && block.opcode.startsWith('floorwarp3d_');
                });
            }
            return false;
        });
    } catch (e) {
        return false;
    }
};

const PackagerIntegrationHOC = function (WrappedComponent) {
    class PackagerIntegrationComponent extends React.Component {
        constructor (props) {
            super(props);
            this.handleClickPackager = this.handleClickPackager.bind(this);
            this.handleMessage = this.handleMessage.bind(this);
        }
        componentDidMount () {
            window.addEventListener('message', this.handleMessage);
        }
        componentWillUnmount () {
            window.removeEventListener('message', this.handleMessage);
        }
        handleClickPackager () {
            if (!this.props.canOpenPackager) return;
            if (hasFloorwarp3DContent(this.props.vm)) {
                // 已有实测：Packager 3.14.0 打包 FloorWarp 项目会报 Unknown extension: floorwarp3d，3D 数据也会丢
                const proceed = window.confirm(
                    '当前项目包含 FloorWarp 3D 内容（3D 角色 / 动画 / 3D 积木）。\n' +
                    'TurboWarp Packager 不认识 FloorWarp 的 3D 扩展，打包出的作品会直接报 ' +
                    '“Unknown extension: floorwarp3d”或丢失 3D 数据，无法运行。\n\n' +
                    '建议先用「文件 → 保存到电脑」导出 .sb3 备份。仍要打开 TurboWarp Packager 吗？'
                );
                if (!proceed) return;
            }
            window.open(`${PACKAGER_URL}/?import_from=${location.origin}`);
        }
        handleMessage (e) {
            if (e.origin !== PACKAGER_ORIGIN) {
                return;
            }

            if (!this.props.canOpenPackager) {
                return;
            }

            const packagerData = e.data.p4;
            if (packagerData.type !== 'ready-for-import') {
                return;
            }

            // The packager needs to know that we will be importing something so it can display a loading screen
            e.source.postMessage({
                p4: {
                    type: 'start-import'
                }
            }, e.origin);

            this.props.vm.saveProjectSb3('arraybuffer')
                .then(buffer => {
                    const name = `${this.props.reduxProjectTitle}.sb3`;
                    e.source.postMessage({
                        p4: {
                            type: 'finish-import',
                            data: buffer,
                            name
                        }
                    }, e.origin, [buffer]);
                })
                .catch(err => {
                    log.error(err);
                    e.source.postMessage({
                        p4: {
                            type: 'cancel-import'
                        }
                    }, e.origin);
                });
        }
        render () {
            const {
                canOpenPackager,
                ...props
            } = this.props;
            return (
                <WrappedComponent
                    onClickPackager={this.handleClickPackager}
                    {...props}
                />
            );
        }
    }
    PackagerIntegrationComponent.propTypes = {
        canOpenPackager: PropTypes.bool,
        reduxProjectTitle: PropTypes.string,
        vm: PropTypes.shape({
            saveProjectSb3: PropTypes.func
        })
    };
    const mapStateToProps = state => ({
        canOpenPackager: getIsShowingProject(state.scratchGui.projectState.loadingState),
        reduxProjectTitle: state.scratchGui.projectTitle,
        vm: state.scratchGui.vm
    });
    const mapDispatchToProps = () => ({});
    return connect(
        mapStateToProps,
        mapDispatchToProps
    )(PackagerIntegrationComponent);
};

export {
    PackagerIntegrationHOC as default
};
