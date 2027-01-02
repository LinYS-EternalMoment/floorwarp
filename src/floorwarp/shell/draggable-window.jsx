import PropTypes from 'prop-types';
import React from 'react';
import styles from './draggable-window.css';

/** 应用内可拖动、可缩放的普通窗口，不再把用户锁在居中的模态弹窗里。 */
const DraggableWindow = ({children, className, height, title, width, position, onClose}) => {
    const [box, setBox] = React.useState(() => ({
        left: position ? position.left : Math.max(16, (window.innerWidth - Math.min(width, window.innerWidth - 32)) / 2),
        top: position ? position.top : Math.max(16, (window.innerHeight - Math.min(height, window.innerHeight - 32)) / 2),
        width: Math.min(width, window.innerWidth - 32),
        height: Math.min(height, window.innerHeight - 32)
    }));
    const drag = React.useRef(null);
    const resizeRaf = React.useRef(0);
    const requestViewResize = () => {
        if (resizeRaf.current) return;
        resizeRaf.current = window.requestAnimationFrame(() => {
            resizeRaf.current = 0;
            window.dispatchEvent(new Event('resize'));
        });
    };
    React.useEffect(() => {
        const onMove = event => {
            const action = drag.current;
            if (!action) return;
            if (action.type === 'drag') {
                setBox(prev => ({...prev,
                    left: Math.max(0, Math.min(window.innerWidth - 120, action.left + event.clientX - action.x)),
                    top: Math.max(0, Math.min(window.innerHeight - 42, action.top + event.clientY - action.y))
                }));
            } else {
                setBox(prev => ({...prev,
                    width: Math.max(320, Math.min(window.innerWidth - action.left, action.width + event.clientX - action.x)),
                    height: Math.max(220, Math.min(window.innerHeight - action.top, action.height + event.clientY - action.y))
                }));
                requestViewResize();
            }
        };
        const onUp = () => {
            if (drag.current && drag.current.type === 'resize') requestViewResize();
            drag.current = null;
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
        return () => {
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
            if (resizeRaf.current) window.cancelAnimationFrame(resizeRaf.current);
        };
    }, []);
    const start = (event, type) => {
        if (event.button !== 0 || event.target.closest('button,input,select,textarea')) return;
        event.preventDefault();
        drag.current = {type, x: event.clientX, y: event.clientY, ...box};
    };
    return (
        <div className={styles.layer}>
            <section className={`${styles.window} ${className || ''}`} style={box} role="dialog" aria-label={title}>
                <header className={styles.header} onPointerDown={event => start(event, 'drag')}>
                    <span>{title}</span><span className={styles.dragHint}>拖动移动窗口</span>
                    <button className={styles.close} title="关闭" type="button" onClick={onClose}>×</button>
                </header>
                <div className={styles.body}>{children}</div>
                <span className={styles.resize} onPointerDown={event => start(event, 'resize')} />
            </section>
        </div>
    );
};
DraggableWindow.propTypes = {
    children: PropTypes.node,
    className: PropTypes.string,
    height: PropTypes.number,
    title: PropTypes.string.isRequired,
    width: PropTypes.number,
    position: PropTypes.object,
    onClose: PropTypes.func.isRequired
};
DraggableWindow.defaultProps = {width: 720, height: 560};
export default DraggableWindow;
